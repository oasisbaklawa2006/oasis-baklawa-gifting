/**
 * Core's Gifting Enquiries receiver rejects the WHOLE enquiry when attribution has
 * more than 20 keys, a value over 512 characters, or a body over 16 KiB. Campaign
 * detail is never worth losing a customer's enquiry for, so it is trimmed to fit.
 *
 * The result depends only on the content, never on key order: a stored enquiry read
 * back from jsonb must produce the identical payload, or Core refuses the retry.
 */

const MAX_KEYS = 20;
const MAX_KEY_LENGTH = 64;
const MAX_VALUE_LENGTH = 512;

/** Most useful first. When there are too many fields, the tail is dropped. */
const FIELDS = ["utm_source", "utm_medium", "utm_campaign"];
const CLICK_IDS = ["gclid", "dclid", "fbclid", "msclkid", "ttclid", "epik"];
const DETAIL = ["utm_content", "utm_term", "landing_path", "at", "referrer"];
const PRIORITY = [FIELDS, CLICK_IDS, DETAIL].flatMap((group) => [
  ...group.map((field) => `last_${field}`),
  ...group.map((field) => `first_${field}`),
]);

const rank = (key: string) => {
  const index = PRIORITY.indexOf(key);
  return index === -1 ? PRIORITY.length : index;
};

const isClickId = (key: string) => CLICK_IDS.includes(key.replace(/^(first|last)_/, ""));

const byteLength = (value: string) => new TextEncoder().encode(value).length;

export function boundAttribution(
  attribution: Record<string, string>,
  maxBytes = Infinity,
): Record<string, string> {
  const out: Record<string, string> = {};
  let keys = 0;
  let bytes = 0;

  const entries = Object.entries(attribution).sort(
    ([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : 1),
  );
  for (const [key, raw] of entries) {
    if (keys === MAX_KEYS) break;
    // PostgreSQL jsonb cannot store NUL or unpaired surrogates.
    const characters = Array.from(raw.replaceAll("\0", "").replace(/\p{Surrogate}/gu, ""));
    if (!characters.length || Array.from(key).length > MAX_KEY_LENGTH) continue;
    // A shortened click ID matches nothing, so it is dropped rather than cut.
    if (characters.length > MAX_VALUE_LENGTH && isClickId(key)) continue;

    const value = characters.slice(0, MAX_VALUE_LENGTH).join("");
    // Six bytes cover the separators PostgreSQL adds when it re-serialises the entry.
    const size = byteLength(JSON.stringify(key)) + byteLength(JSON.stringify(value)) + 6;
    if (bytes + size > maxBytes) continue;
    out[key] = value;
    keys += 1;
    bytes += size;
  }
  return out;
}
