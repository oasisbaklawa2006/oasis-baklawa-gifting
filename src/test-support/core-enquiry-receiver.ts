/**
 * Test double for Core's Gifting Enquiries receiver. It enforces the published contract
 * (oasis-supabase-core: docs/programme/GIFTING_ENQUIRY_RECEIVER_CONTRACT.md, migration
 * 20261119020052_gifting_enquiry_replay_recovery.sql), so a payload Core would refuse
 * is refused here too. Keep it in step with Core when that contract changes.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/i;
const TEXT_LIMITS = { email: 254, phone: 24, name: 120, company: 160, message: 2000 } as const;
const KEYS = ["kind", "source", "consent", "attribution", ...Object.keys(TEXT_LIMITS)];
const KINDS = ["contact", "corporate", "wedding", "partnership"];

type Json = Record<string, unknown>;

const length = (value: string) => Array.from(value).length;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function storable(value: unknown): boolean {
  if (typeof value === "string") return !/\0|\p{Surrogate}/u.test(value);
  if (typeof value !== "object" || value === null) return true;
  return Object.entries(value).every(([key, child]) => storable(key) && storable(child));
}

function valid(payload: Json): boolean {
  if (!storable(payload) || Object.keys(payload).some((key) => !KEYS.includes(key))) return false;
  for (const [key, limit] of Object.entries(TEXT_LIMITS)) {
    const value = payload[key] ?? null;
    if (value !== null && (typeof value !== "string" || length(value) > limit)) return false;
  }
  const { kind, source, email, phone, consent, attribution = {} } = payload;
  if (typeof kind !== "string" || !KINDS.includes(kind)) return false;
  if (typeof source !== "string" || length(source) < 2 || length(source) > 80) return false;
  if (typeof email === "string" && email && !/^[^@\s]+@[^@\s]+$/.test(email)) return false;
  if (typeof phone === "string" && phone && length(phone) < 6) return false;

  if (!isObject(consent) || typeof consent["marketing"] !== "boolean") return false;
  if (Object.keys(consent).some((key) => !["marketing", "timestamp"].includes(key))) return false;
  const timestamp = consent["timestamp"] ?? null;
  if (timestamp !== null && (typeof timestamp !== "string" || !TIMESTAMP.test(timestamp))) {
    return false;
  }

  return (
    isObject(attribution) &&
    Object.keys(attribution).length <= 20 &&
    Object.entries(attribution).every(
      ([key, value]) => length(key) <= 64 && typeof value === "string" && length(value) <= 512,
    )
  );
}

/** Key order never matters to Core, so it must not matter here. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, child: unknown) =>
    isObject(child)
      ? Object.fromEntries(Object.entries(child).sort(([a], [b]) => (a < b ? -1 : 1)))
      : child,
  );
}

export function createCoreEnquiryReceiver(token: string) {
  const stored = new Map<string, Json>();
  const statuses: number[] = [];

  const handle = (init: RequestInit | undefined): Response => {
    const headers = new Headers(init?.headers);
    const reply = (status: number, body: Json) => Response.json(body, { status });
    if (headers.get("authorization") !== `Bearer ${token}`) {
      return reply(401, { error: "unauthorized" });
    }
    const id = headers.get("idempotency-key") ?? "";
    if (!UUID.test(id)) return reply(400, { error: "idempotency_key_required" });
    const body = String(init?.body);
    if (new TextEncoder().encode(body).length > 16 * 1024) {
      return reply(413, { error: "payload_too_large" });
    }
    const payload: unknown = JSON.parse(body);
    if (!isObject(payload) || !valid(payload)) return reply(422, { error: "invalid_payload" });

    const previous = stored.get(id);
    if (previous && canonical(previous) !== canonical(payload)) {
      return reply(409, { error: "payload_conflict" });
    }
    stored.set(id, payload);
    return reply(previous ? 200 : 201, {
      status: "accepted",
      queue: "gifting_enquiries",
      sourceLeadId: id,
      enquiryId: `enquiry-${id}`,
      replayed: Boolean(previous),
    });
  };

  return {
    stored,
    statuses,
    fetch: async (_url: unknown, init?: RequestInit): Promise<Response> => {
      const response = handle(init);
      statuses.push(response.status);
      return response;
    },
  };
}
