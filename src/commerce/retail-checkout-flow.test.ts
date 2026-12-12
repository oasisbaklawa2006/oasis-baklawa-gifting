import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { runRetailCheckout, type RetailCheckoutPort } from "./retail-checkout-flow";
import type { RetailCall } from "./retail-checkout-client";

const NOW = new Date("2026-12-11T10:00:00.000Z");
const A = "6f1c1c58-5b7e-4a0e-9d6c-1f2a3b4c5d6e";
const B = "7a2d2d69-6c8f-4b1f-8e7d-2a3b4c5d6e7f";
const KEY = "idem-key-0123456789";
const ok = <T>(data: T): RetailCall<T> => ({ ok: true, data });
const tax = { cgst: 0, sgst: 0, igst: 0 };
const quote = (over: Record<string, unknown> = {}) => ({
  quoteId: "9c4f4f8b-8ea1-4d31-8a9f-4c5d6e7f8091",
  currency: "INR" as const,
  priceDisplayMode: "inclusive" as const,
  lines: [
    {
      productId: A,
      quantity: 2,
      hsn: "1",
      unitPriceInclusive: 590,
      gstRatePercent: 18,
      lineTotalInclusive: 1180,
      taxableValue: 1000,
      tax,
    },
  ],
  shipping: { feeInclusive: 0, gstRatePercent: 18, taxableValue: 0, tax },
  totals: {
    inclusiveTotal: 1180,
    taxableTotal: 1000,
    taxTotal: 180,
    cgst: 90,
    sgst: 90,
    igst: 0,
    supply: "intra_state" as const,
  },
  expiresAt: "2026-12-11T10:10:00.000Z",
  ...over,
});
const order = (over: Record<string, unknown> = {}) => ({
  orderId: "ad5a5a9c-9fb2-4e42-9bb0-5d6e7f8091a2",
  status: "pending_payment" as const,
  totalInr: 1180,
  reservationExpiresAt: "2026-12-11T10:30:00.000Z",
  stockReservationEnforced: false as const,
  ...over,
});
const intent = (over: Record<string, unknown> = {}) => ({
  keyId: "rzp_test_abc123",
  razorpayOrderId: "order_ABCdef123456",
  amountPaise: 118000,
  currency: "INR" as const,
  ...over,
});
function port(over: Partial<Record<keyof RetailCheckoutPort, unknown>> = {}) {
  const p = {
    startSession: vi
      .fn()
      .mockResolvedValue(
        ok({ sessionToken: `rsess_${"a".repeat(64)}`, expiresAt: "2026-12-11T11:00:00.000Z" }),
      ),
    quote: vi.fn().mockResolvedValue(ok(quote())),
    order: vi.fn().mockResolvedValue(ok(order())),
    paymentIntent: vi.fn().mockResolvedValue(ok(intent())),
    ...over,
  };
  return p as unknown as RetailCheckoutPort & typeof p;
}
const input = {
  accessToken: "widget-token",
  request: { lines: [{ productId: A, quantity: 2 }] },
  idempotencyKey: KEY,
};
const open = { now: () => NOW, hold: () => null };

describe("retail checkout flow (WA-16)", () => {
  it("is blocked by the payment launch hold by default and never calls Core", async () => {
    const p = port();
    const result = await runRetailCheckout(p, input, { now: () => NOW });
    expect(result).toMatchObject({ ok: false, stage: "launch_hold" });
    expect(p.startSession).not.toHaveBeenCalled();
  });

  it("completes a sandbox sequence with live capture disabled and reconciled amounts", async () => {
    const p = port();
    const result = await runRetailCheckout(p, input, open);
    expect(result).toMatchObject({ ok: true, liveCaptureEnabled: false });
    expect(p.order).toHaveBeenCalledWith(expect.stringMatching(/^rsess_/), quote().quoteId, KEY);
  });

  it("rejects bad input before any call", async () => {
    for (const bad of [
      { ...input, idempotencyKey: "short" },
      { ...input, accessToken: "" },
      { ...input, request: { lines: [] } },
      { ...input, request: { lines: [{ productId: A, quantity: 0 }] } },
      {
        ...input,
        request: {
          lines: [
            { productId: A, quantity: 1 },
            { productId: A.toUpperCase(), quantity: 1 },
          ],
        },
      },
    ]) {
      const p = port();
      expect(await runRetailCheckout(p, bad, open)).toMatchObject({ ok: false, stage: "input" });
      expect(p.startSession).not.toHaveBeenCalled();
    }
  });

  it("fails closed when Core's quote does not match the request or has expired", async () => {
    for (const q of [
      quote({ lines: [{ ...quote().lines[0], quantity: 3 }] }),
      quote({ lines: [{ ...quote().lines[0], productId: B }] }),
      quote({ expiresAt: "2026-12-11T09:59:59.000Z" }),
    ]) {
      const p = port({ quote: vi.fn().mockResolvedValue(ok(q)) });
      expect(await runRetailCheckout(p, input, open)).toMatchObject({ ok: false, stage: "quote" });
      expect(p.order).not.toHaveBeenCalled();
    }
  });

  it("fails closed when the order is not pending payment or its total differs from the quote", async () => {
    const paid = port({ order: vi.fn().mockResolvedValue(ok(order({ status: "paid" }))) });
    expect(await runRetailCheckout(paid, input, open)).toMatchObject({
      ok: false,
      stage: "order",
      reason: "order_not_pending_payment",
    });
    const drift = port({ order: vi.fn().mockResolvedValue(ok(order({ totalInr: 1180.5 }))) });
    expect(await runRetailCheckout(drift, input, open)).toMatchObject({
      ok: false,
      stage: "order",
      reason: "order_total_mismatch",
    });
    expect(drift.paymentIntent).not.toHaveBeenCalled();
  });

  it("fails closed when the payment intent amount differs from the order total", async () => {
    const p = port({
      paymentIntent: vi.fn().mockResolvedValue(ok(intent({ amountPaise: 118001 }))),
    });
    expect(await runRetailCheckout(p, input, open)).toMatchObject({
      ok: false,
      stage: "payment_intent",
      reason: "intent_amount_mismatch",
    });
  });

  it("reports the failing stage when Core calls fail", async () => {
    const fail: RetailCall<never> = { ok: false, kind: "blocked", error: "not_activated" };
    expect(
      await runRetailCheckout(port({ startSession: vi.fn().mockResolvedValue(fail) }), input, open),
    ).toMatchObject({ ok: false, stage: "session", reason: "blocked" });
    expect(
      await runRetailCheckout(
        port({ paymentIntent: vi.fn().mockResolvedValue(fail) }),
        input,
        open,
      ),
    ).toMatchObject({ ok: false, stage: "payment_intent" });
  });

  it("is not wired into any route or server function", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (
          /\.(ts|tsx)$/.test(entry.name) &&
          !/\.test\.tsx?$/.test(entry.name) &&
          !full.endsWith("retail-checkout-flow.ts") &&
          readFileSync(full, "utf8").includes("retail-checkout-flow")
        )
          hits.push(full);
      }
    };
    walk("src");
    expect(hits).toEqual([]);
  });
});
