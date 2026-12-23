/**
 * LEAD / SUBSCRIPTION PERSISTENCE (server-only)
 *
 * One store for every capture surface: newsletter, contact, corporate,
 * wedding, rewards and partnership. Records are de-duplicated on a normalized
 * email/phone key, keep the consent timestamp and source, and are marked
 * `pending_sync` until Appverse/Central accepts them. Klaviyo marketing delivery
 * is tracked independently and cannot mark the operational handoff as synced.
 *
 * DURABILITY: backed by the project database (`public.website_leads`) through
 * the repository port in `src/lib/persistence`. Writes are idempotent on the
 * dedupe key, so a retried submission updates one row rather than creating a
 * duplicate. No customer-facing success is shown unless the write succeeded.
 */

import type { LeadInput } from "./leads.functions";
import { boundAttribution } from "./marketing/attribution-limits";
import { leadsRepository } from "./persistence/index.server";
import { dedupeKey } from "./persistence/memory-repositories";
import type {
  LeadDraft,
  LeadKind,
  LeadRecord,
  LeadSyncState,
  SaveLeadOutcome,
} from "./persistence/types";

export type { LeadDraft, LeadKind, LeadRecord, LeadSyncState, SaveLeadOutcome };
export { dedupeKey };

const ENQUIRY_KINDS: LeadKind[] = ["corporate", "wedding", "contact", "partnership"];

/**
 * The stored form of a submission. For an enquiry it must be identical on every retry
 * of the same submission id, because Core permanently refuses a changed payload.
 */
export function toLeadDraft(data: LeadInput, now = new Date()): LeadDraft {
  const submissionId = ENQUIRY_KINDS.includes(data.kind) ? data.submissionId : undefined;
  return {
    kind: data.kind,
    ...(submissionId ? { submissionId } : {}),
    ...(data.email ? { email: data.email.trim().toLowerCase() } : {}),
    ...(data.phone ? { phone: data.phone } : {}),
    ...(data.name ? { name: data.name } : {}),
    ...(data.company ? { company: data.company } : {}),
    ...(data.message ? { message: data.message } : {}),
    attribution: boundAttribution(data.attribution ?? {}),
    consent: {
      marketing: data.marketingConsent,
      // No consent given means no consent time to record. A fresh time here made every
      // retry look like a different enquiry.
      timestamp: data.marketingConsent ? (data.consentAt ?? now.toISOString()) : null,
    },
    source: data.source,
  };
}

export async function saveLead(draft: LeadDraft): Promise<SaveLeadOutcome> {
  const repository = leadsRepository();
  if (repository.durability !== "durable") {
    return { ok: false, reason: "Durable lead storage is not configured." };
  }
  return repository.save(draft);
}

export async function markSync(key: string, state: LeadSyncState, detail?: string): Promise<void> {
  await leadsRepository().markSync(key, state, detail);
}

export async function leadCounts(): Promise<Record<LeadSyncState, number>> {
  return leadsRepository().counts();
}

/** Records still owed to Oasis Central — an explicit backlog, never assumed sent. */
export async function pendingSyncLeads(limit = 50): Promise<LeadRecord[]> {
  return leadsRepository().pendingSync(limit);
}
