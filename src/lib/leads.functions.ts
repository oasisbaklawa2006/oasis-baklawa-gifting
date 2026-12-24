/**
 * ONE TYPED LEAD / SUBSCRIPTION SERVICE
 *
 * Every capture surface (newsletter, contact, corporate, wedding, rewards,
 * partnership) calls this. The record is persisted durably first, then
 * handed off to Central for enquiries and to Klaviyo when consent is present. The
 * UI is told exactly what happened — a queued record is reported as queued,
 * never as "sent", and a failed write is never reported as success.
 */

import { createServerFn } from "@tanstack/react-start";

import { leadSchema } from "@/lib/lead-input";
import { staffStatusMiddleware } from "@/lib/staff-access-middleware";

export { LEAD_KINDS, type LeadInput } from "@/lib/lead-input";

export type LeadResult =
  | { status: "saved"; deduped: boolean; syncState: "pending_sync" | "synced" | "failed" }
  | { status: "invalid"; reason: string }
  | { status: "unavailable"; reason: string };

export const submitLead = createServerFn({ method: "POST" })
  .validator((input: unknown) => leadSchema.parse(input))
  .handler(async ({ data }): Promise<LeadResult> => {
    if (
      ["corporate", "wedding", "contact", "partnership"].includes(data.kind) &&
      !data.submissionId
    ) {
      return { status: "invalid", reason: "An enquiry submission identifier is required." };
    }
    if (data.submissionId && data.marketingConsent && !data.consentAt) {
      return { status: "invalid", reason: "The time consent was given is required." };
    }
    if (!data.email && !data.phone) {
      return { status: "invalid", reason: "An email address or phone number is required." };
    }

    const { markSync, saveLead, toLeadDraft } = await import("./leads.server");

    const outcome = await saveLead(toLeadDraft(data));

    // Nothing stored means nothing promised.
    if (!outcome.ok) {
      console.error("Lead persistence failed", outcome.reason);
      return {
        status: "unavailable",
        reason:
          "We couldn’t save your details just now. Please try again shortly, or email info@oasisbaklawa.com.",
      };
    }

    const record = outcome.record;
    const { databaseConfigured } = await import("./persistence/database.server");
    const { sendGiftingEnquiry } = await import("./gifting-enquiry-handoff.server");
    // 1) Forward only durable enquiries with a stable identity across redeploys.
    const handoff = databaseConfigured()
      ? await sendGiftingEnquiry(record, {
          endpoint: process.env["GIFTING_ENQUIRIES_ENDPOINT"],
          token: process.env["GIFTING_ENQUIRIES_TOKEN"],
        })
      : { status: "skipped" as const };
    const syncState = handoff.status === "skipped" ? record.syncState : handoff.status;

    // 2) Klaviyo profile, only with marketing consent.
    if (data.marketingConsent) {
      try {
        const { upsertKlaviyoProfile } = await import("./marketing/server-events.server");
        const properties: Record<string, unknown> = {
          ...(data.properties ?? {}),
          oasis_source: data.source,
          oasis_lead_kind: data.kind,
          ...(record.consent.timestamp ? { oasis_consent_at: record.consent.timestamp } : {}),
          ...(record.attribution["first_utm_source"]
            ? { oasis_first_source: record.attribution["first_utm_source"] }
            : {}),
          ...(record.attribution["last_utm_campaign"]
            ? { oasis_last_campaign: record.attribution["last_utm_campaign"] }
            : {}),
        };
        await upsertKlaviyoProfile({
          ...(record.email ? { email: record.email } : {}),
          ...(record.phone ? { phone: record.phone } : {}),
          properties,
        });
        // Marketing delivery does not settle the outstanding Central/Appverse handoff.
        // Only a confirmed Central response may mark the operational sync state as "synced".
      } catch {
        /* Klaviyo failure never loses the persisted record */
      }
    }

    if (handoff.status !== "skipped") {
      await markSync(
        record.key,
        handoff.status,
        handoff.status === "failed" ? handoff.detail : undefined,
      );
    }
    return { status: "saved", deduped: outcome.deduped, syncState };
  });

/** Pending-sync counters for the private status surface. */
export const leadQueueStatus = createServerFn({ method: "GET" })
  .middleware([staffStatusMiddleware])
  .handler(async () => {
    const { leadCounts } = await import("./leads.server");
    return leadCounts();
  });
