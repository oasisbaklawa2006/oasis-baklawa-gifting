/** What every capture form submits. The browser and the server check the same rules. */

import { z } from "zod";

import { MAX_MESSAGE_LENGTH } from "@/lib/marketing/enquiry-message";

export const LEAD_KINDS = [
  "newsletter",
  "contact",
  "corporate",
  "wedding",
  "rewards",
  "partnership",
] as const;

export const leadSchema = z.object({
  kind: z.enum(LEAD_KINDS),
  submissionId: z.string().uuid().optional(),
  email: z.string().email().optional(),
  phone: z.string().min(6).max(24).optional(),
  name: z.string().max(120).optional(),
  company: z.string().max(160).optional(),
  message: z.string().max(MAX_MESSAGE_LENGTH).optional(),
  /** Where on the site the capture happened, e.g. "footer-newsletter". */
  source: z.string().min(2).max(80),
  marketingConsent: z.boolean(),
  /** When consent was given. An enquiry with consent needs it so retries stay identical. */
  consentAt: z.iso.datetime().optional(),
  /** Approved, non-identifying campaign fields only. */
  attribution: z.record(z.string(), z.string()).optional(),
  /** Restrained profile properties (occasion, product family, recipient band). */
  properties: z.record(z.string(), z.string()).optional(),
});

export type LeadInput = z.infer<typeof leadSchema>;

const FIELD_PROBLEMS: Record<string, string> = {
  email: "Please enter a complete email address, such as name@example.com.",
  phone: "Please enter a phone number of 6 to 24 characters, or leave it blank.",
  name: "Please shorten the name to 120 characters.",
  company: "Please shorten the company name to 160 characters.",
  message: "Please shorten your message.",
};

/**
 * The server rejects a bad field by throwing, which the form can only report as a
 * failed send. Checking first lets the customer see what to correct.
 */
export function leadInputProblem(input: unknown): string | null {
  const result = leadSchema.safeParse(input);
  if (result.success) return null;
  for (const issue of result.error.issues) {
    const problem = FIELD_PROBLEMS[String(issue.path[0])];
    if (problem) return problem;
  }
  return null;
}
