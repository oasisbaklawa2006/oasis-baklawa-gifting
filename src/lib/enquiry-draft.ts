/**
 * Carries a selection made elsewhere on the site into the contact form. It is held in the
 * browser session, not the address bar, because it can include a personal gift message.
 */
import { products } from "@/data/catalog";

const KEY = "oasis-enquiry-draft";
let memoryDraft = "";

export function saveEnquiryDraft(text: string): void {
  memoryDraft = text;
  try {
    sessionStorage.setItem(KEY, text);
  } catch {
    // Storage can be blocked; the in-memory copy still covers in-site navigation.
  }
}

/** Returns the saved draft once, then forgets it. */
export function takeEnquiryDraft(): string {
  let text = memoryDraft;
  memoryDraft = "";
  try {
    text = sessionStorage.getItem(KEY) || text;
    sessionStorage.removeItem(KEY);
  } catch {
    // Fall back to the in-memory copy.
  }
  return text;
}

export function productEnquiry(slug: string, variantId?: string): string {
  const product = products.find((item) => item.slug === slug);
  if (!product) return "";
  const variant = product.variants.find((item) => item.id === variantId);
  const pack = variant ? ` (${variant.label})` : "";
  return `I would like to enquire about ${product.name}${pack}.`;
}

export function boxEnquiry(input: {
  box: string;
  items: { name: string; count: number }[];
  finishes: string[];
  message: string;
}): string {
  return [
    `I would like a quote for this selection: ${input.box}.`,
    ...input.items.map((item) => `${item.count} × ${item.name}`),
    ...input.finishes,
    ...(input.message.trim() ? [`Gift card message: ${input.message.trim()}`] : []),
  ].join("\n");
}
