/**
 * WA-16: guarded retail checkout sequence (session -> quote -> order -> sandbox payment intent) with cross-response
 * reconciliation that the per-response schemas cannot do on their own.
 *
 * STATUS: NOT WIRED to any route or server function. The payment launch hold (`orderSubmissionHold`) is checked first and,
 * while `paymentLaunchPolicy.operational` is false, blocks every call. Live Razorpay capture is not representable here:
 * the result carries `liveCaptureEnabled: false`, and the client only accepts `rzp_test_` key ids. Activation needs sandbox/
 * runtime certification, a deployed Core `retail-checkout`, and an explicit launch-policy change by the release owner.
 */
import { orderSubmissionHold } from "../payments/launch-policy";
import type {
  RetailCall,
  RetailOrder,
  RetailPaymentIntent,
  RetailQuote,
} from "./retail-checkout-client";

export type RetailCheckoutPort = {
  startSession(
    accessToken: string,
  ): Promise<RetailCall<{ sessionToken: string; expiresAt: string }>>;
  quote(sessionToken: string, request: unknown): Promise<RetailCall<RetailQuote>>;
  order(
    sessionToken: string,
    quoteId: string,
    idempotencyKey: string,
  ): Promise<RetailCall<RetailOrder>>;
  paymentIntent(sessionToken: string, orderId: string): Promise<RetailCall<RetailPaymentIntent>>;
};

export type RetailQuoteRequest = { lines: { productId: string; quantity: number }[] } & Record<
  string,
  unknown
>;

export type RetailCheckoutStage =
  "launch_hold" | "input" | "session" | "quote" | "order" | "payment_intent";
export type RetailCheckoutResult =
  | {
      ok: true;
      liveCaptureEnabled: false;
      quote: RetailQuote;
      order: RetailOrder;
      paymentIntent: RetailPaymentIntent;
    }
  | { ok: false; stage: RetailCheckoutStage; reason: string };

const fail = (stage: RetailCheckoutStage, reason: string): RetailCheckoutResult => ({
  ok: false,
  stage,
  reason,
});
const IDEMPOTENCY_KEY = /^[A-Za-z0-9._-]{16,128}$/;
const paise = (inr: number) => Math.round(inr * 100);

const lineSignature = (lines: readonly { productId: string; quantity: number }[]) =>
  lines
    .map((l) => `${l.productId.toLowerCase()}:${l.quantity}`)
    .sort()
    .join("|");

export async function runRetailCheckout(
  port: RetailCheckoutPort,
  input: { accessToken: string; request: RetailQuoteRequest; idempotencyKey: string },
  options: { now?: () => Date; hold?: () => ReturnType<typeof orderSubmissionHold> } = {},
): Promise<RetailCheckoutResult> {
  const hold = (options.hold ?? orderSubmissionHold)();
  if (hold) return fail("launch_hold", hold.reason);

  const lines = input.request.lines;
  if (
    !input.accessToken ||
    !Array.isArray(lines) ||
    lines.length === 0 ||
    !IDEMPOTENCY_KEY.test(input.idempotencyKey)
  ) {
    return fail("input", "invalid_checkout_input");
  }
  if (lines.some((l) => !l.productId || !Number.isInteger(l.quantity) || l.quantity < 1))
    return fail("input", "invalid_line");
  if (new Set(lines.map((l) => l.productId.toLowerCase())).size !== lines.length)
    return fail("input", "duplicate_line");

  const session = await port.startSession(input.accessToken);
  if (!session.ok) return fail("session", session.kind);

  const quote = await port.quote(session.data.sessionToken, input.request);
  if (!quote.ok) return fail("quote", quote.kind);
  const now = (options.now ?? (() => new Date()))().getTime();
  const expires = Date.parse(quote.data.expiresAt);
  if (!Number.isFinite(expires) || expires <= now) return fail("quote", "quote_expired");
  // Core's quote must account for exactly the requested products and quantities.
  if (lineSignature(quote.data.lines) !== lineSignature(lines))
    return fail("quote", "quote_lines_mismatch");

  const order = await port.order(
    session.data.sessionToken,
    quote.data.quoteId,
    input.idempotencyKey,
  );
  if (!order.ok) return fail("order", order.kind);
  if (order.data.status !== "pending_payment") return fail("order", "order_not_pending_payment");
  if (paise(order.data.totalInr) !== paise(quote.data.totals.inclusiveTotal))
    return fail("order", "order_total_mismatch");

  const intent = await port.paymentIntent(session.data.sessionToken, order.data.orderId);
  if (!intent.ok) return fail("payment_intent", intent.kind);
  if (intent.data.amountPaise !== paise(order.data.totalInr))
    return fail("payment_intent", "intent_amount_mismatch");

  return {
    ok: true,
    liveCaptureEnabled: false,
    quote: quote.data,
    order: order.data,
    paymentIntent: intent.data,
  };
}
