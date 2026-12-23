/**
 * Core's enquiry contract has no fields for quantity, date, topic or type, and it
 * rejects unknown ones. Those answers travel as labelled lines above the customer's
 * own message, so the team reads everything that was entered.
 */

export const MAX_MESSAGE_LENGTH = 2000;

/** Leaves room for the labelled answers within the 2000-character message limit. */
export const MAX_BRIEF_LENGTH = 1700;

export type EnquiryDetail = { field: string; label: string };

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value.trim() : "");

export function composeEnquiryMessage(
  data: FormData,
  details: EnquiryDetail[] = [],
): string | undefined {
  const lines = details.flatMap(({ field, label }) => {
    const value = text(data.get(field));
    return value ? [`${label}: ${value}`] : [];
  });
  const body = text(data.get("message")) || text(data.get("brief"));
  return [lines.join("\n"), body].filter(Boolean).join("\n\n") || undefined;
}
