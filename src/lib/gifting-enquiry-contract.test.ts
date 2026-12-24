import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCoreEnquiryReceiver } from "@/test-support/core-enquiry-receiver";

import { sendGiftingEnquiry } from "./gifting-enquiry-handoff.server";
import { leadInputProblem, type LeadInput } from "./lead-input";
import { saveLead, toLeadDraft } from "./leads.server";
import {
  approvedAttributionFields,
  emptyAttribution,
  mergeAttribution,
  parseTouch,
} from "./marketing/attribution";
import { boundAttribution } from "./marketing/attribution-limits";
import {
  MAX_BRIEF_LENGTH,
  MAX_MESSAGE_LENGTH,
  composeEnquiryMessage,
} from "./marketing/enquiry-message";

const TOKEN = "synthetic-enquiry-token-0123456789-abcdef";
const ENDPOINT = "https://abcdefghijklmnopqrst.supabase.co/functions/v1/gifting-enquiries";
const ID = "196ffd60-f3e0-40ff-be07-c5cca531403b";

const input: LeadInput = {
  kind: "corporate",
  submissionId: ID,
  email: "enquiry@example.invalid",
  name: "Test Customer",
  message: "A synthetic enquiry.",
  source: "corporate-page",
  marketingConsent: false,
};

/** What a visitor who arrives through one ad, then another, carries on the enquiry. */
function adClicks(extra = "") {
  const params =
    "utm_source=google&utm_medium=cpc&utm_campaign=diwali&utm_content=hero&utm_term=gifts" +
    "&gclid=g1&dclid=d1&fbclid=f1&msclkid=m1&ttclid=t1&epik=e1";
  const touch = (campaign: string) =>
    parseTouch(
      `https://example.com/corporate?${params}&visit=${campaign}${extra}`,
      "https://www.google.com/",
    );
  return approvedAttributionFields(
    mergeAttribution(mergeAttribution(emptyAttribution, touch("first")), touch("last")),
  );
}

let core: ReturnType<typeof createCoreEnquiryReceiver>;

beforeEach(() => {
  core = createCoreEnquiryReceiver(TOKEN);
  vi.stubGlobal("fetch", core.fetch);
  vi.stubEnv("GIFTING_ENQUIRIES_ENDPOINT", ENDPOINT);
  vi.stubEnv("GIFTING_ENQUIRIES_TOKEN", TOKEN);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("ad-click attribution never costs an enquiry", () => {
  it("delivers an enquiry carrying every campaign field from two visits", async () => {
    const attribution = adClicks();
    expect(Object.keys(attribution)).toHaveLength(28);

    await expect(saveLead(toLeadDraft({ ...input, attribution }))).resolves.toMatchObject({
      ok: true,
    });
    const sent = core.stored.get(ID)!["attribution"] as Record<string, string>;
    expect(Object.keys(sent)).toHaveLength(20);
    expect(sent).toMatchObject({
      first_utm_source: "google",
      last_utm_campaign: "diwali",
      first_gclid: "g1",
      last_gclid: "g1",
    });
    for (const field of ["utm_medium", "dclid", "fbclid", "msclkid", "ttclid", "epik"]) {
      expect(sent).toHaveProperty(`first_${field}`);
      expect(sent).toHaveProperty(`last_${field}`);
    }
  });

  it("delivers an enquiry whose landing page address is far over the limit", async () => {
    const attribution = adClicks(`&x=${"y".repeat(3000)}`);
    await saveLead(toLeadDraft({ ...input, attribution }));
    expect(core.statuses).toEqual([201]);
  });

  it("fits the body limit when the message is long and multi-byte", async () => {
    const attribution = Object.fromEntries(
      Object.keys(adClicks()).map((key) => [key, "मिठाई".repeat(400)]),
    );
    const message = "क".repeat(MAX_MESSAGE_LENGTH);
    await saveLead(toLeadDraft({ ...input, message, attribution }));
    expect(core.statuses).toEqual([201]);
    expect(core.stored.get(ID)!["message"]).toBe(message);
  });

  it("trims an already stored row, whatever order its fields come back in", async () => {
    const attribution = { ...adClicks(`&x=${"y".repeat(3000)}`), other_b: "b", other_a: "a" };
    const reversed = Object.fromEntries(Object.entries(attribution).reverse());
    for (const fields of [attribution, reversed]) {
      const record = {
        ...toLeadDraft(input),
        attribution: fields,
        id: ID,
        key: "synthetic",
        submissionCount: 1,
        createdAt: "",
        updatedAt: "",
        syncState: "pending_sync" as const,
      };
      await sendGiftingEnquiry(record, { endpoint: ENDPOINT, token: TOKEN });
    }
    expect(core.statuses).toEqual([201, 200]);
  });

  it("drops an oversized click ID and removes characters Core cannot store", () => {
    expect(
      boundAttribution({
        last_gclid: "g".repeat(513),
        last_utm_source: "goo\0gle\ud800",
        last_utm_term: "😀".repeat(600),
        last_utm_medium: "\0",
      }),
    ).toEqual({ last_utm_source: "google", last_utm_term: "😀".repeat(512) });
  });
});

describe("retrying the same enquiry", () => {
  it("is accepted as a replay when the first reply was lost", async () => {
    const first = toLeadDraft(input, new Date("2026-12-23T10:00:00Z"));
    vi.stubGlobal("fetch", async (url: unknown, init?: RequestInit) => {
      await core.fetch(url, init);
      throw new Error("reply lost");
    });
    await expect(saveLead(first)).resolves.toMatchObject({ ok: false });

    vi.stubGlobal("fetch", core.fetch);
    const retry = toLeadDraft(input, new Date("2026-12-23T10:00:09Z"));
    await expect(saveLead(retry)).resolves.toMatchObject({ ok: true });
    expect(core.statuses).toEqual([201, 200]);
    expect(core.stored.size).toBe(1);
  });

  it("keeps the customer's consent time when consent was given", async () => {
    const consented = { ...input, marketingConsent: true, consentAt: "2026-12-23T09:59:00.000Z" };
    await saveLead(toLeadDraft(consented, new Date("2026-12-23T10:00:00Z")));
    await saveLead(toLeadDraft(consented, new Date("2026-12-23T10:00:09Z")));
    expect(core.statuses).toEqual([201, 200]);
    expect(core.stored.get(ID)!["consent"]).toEqual({
      marketing: true,
      timestamp: "2026-12-23T09:59:00.000Z",
    });
  });

  it("still refuses changed content under the same submission id", async () => {
    await saveLead(toLeadDraft(input));
    await expect(
      saveLead(toLeadDraft({ ...input, message: "Something else." })),
    ).resolves.toMatchObject({ ok: false });
    expect(core.statuses).toEqual([201, 409]);
  });
});

describe("form answers reach the team", () => {
  const details = [
    { field: "type", label: "Enquiry type" },
    { field: "quantity", label: "Approximate quantity" },
    { field: "date", label: "Required by" },
  ];

  it("puts every answer in the delivered message", async () => {
    const form = new FormData();
    form.set("type", "Hospitality");
    form.set("quantity", " 250 boxes ");
    form.set("date", "2027-01-20");
    form.set("brief", "Delhi and Amritsar.");
    const message = composeEnquiryMessage(form, details)!;

    await saveLead(toLeadDraft({ ...input, message }));
    expect(core.stored.get(ID)!["message"]).toBe(
      "Enquiry type: Hospitality\nApproximate quantity: 250 boxes\nRequired by: 2027-01-20\n\nDelhi and Amritsar.",
    );
  });

  it("omits blank answers and sends nothing for an empty form", () => {
    const form = new FormData();
    form.set("quantity", "  ");
    expect(composeEnquiryMessage(form, details)).toBeUndefined();
    form.set("type", "Hospitality");
    expect(composeEnquiryMessage(form, details)).toBe("Enquiry type: Hospitality");
  });

  it("leaves room for the longest answers beside the longest brief", () => {
    const form = new FormData();
    form.set("type", "Wholesale & retail supply");
    form.set("quantity", "9".repeat(60));
    form.set("date", "2027-01-20");
    form.set("brief", "b".repeat(MAX_BRIEF_LENGTH));
    expect(composeEnquiryMessage(form, details)!.length).toBeLessThanOrEqual(MAX_MESSAGE_LENGTH);
  });
});

describe("a field the server would refuse", () => {
  it.each([
    [{ email: "test@test" }, "complete email address"],
    [{ phone: "1234" }, "phone number"],
    [{ message: "m".repeat(MAX_MESSAGE_LENGTH + 1) }, "shorten your message"],
  ])("is named to the customer: %o", (change, expected) => {
    expect(leadInputProblem({ ...input, ...change })).toContain(expected);
  });

  it("raises nothing for a valid enquiry", () => {
    expect(leadInputProblem({ ...input, phone: "+91 98765 43210" })).toBeNull();
  });
});
