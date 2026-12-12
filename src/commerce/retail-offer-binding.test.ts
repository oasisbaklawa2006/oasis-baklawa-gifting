import { describe, expect, it } from "vitest";

import { bindRetailOffers, offerFor } from "./retail-offer-binding";
import {
  canDisplayLiveRetailPrice,
  canEnableRetailOrdering,
} from "../lib/catalogue/retail-offer-policy";
import type { RetailPriceDisplay } from "./retail-checkout-client";

const A = "6f1c1c58-5b7e-4a0e-9d6c-1f2a3b4c5d6e";
const B = "7a2d2d69-6c8f-4b1f-8e7d-2a3b4c5d6e7f";
const C = "8b3e3e7a-7d90-4c20-9f8e-3b4c5d6e7f80";
const priced = (productId: string, unit = 1180, tax = 180) => ({
  productId,
  available: true as const,
  unitPriceInclusive: unit,
  gstRatePercent: 18,
  taxIncludedPerUnit: tax,
});
const display = (items: RetailPriceDisplay["items"]): RetailPriceDisplay => ({
  priceDisplayMode: "inclusive",
  currency: "INR",
  items,
});

describe("retail offer binding (WA-15)", () => {
  it("shows a price only for a catalogued, owner-approved product with a Core-verified price", () => {
    const b = bindRetailOffers({
      catalogueProductIds: [A, B],
      approvedProductIds: [A],
      priceDisplay: display([priced(A), priced(B)]),
    });
    const a = offerFor(b, A);
    expect(a.price).toEqual({ unitPriceInclusive: 1180, taxIncludedPerUnit: 180 });
    expect(canDisplayLiveRetailPrice(a.evidence)).toBe(true);
    const unapproved = offerFor(b, B);
    expect(unapproved.price).toBeNull();
    expect(unapproved.priceBlocker).toBe("not_approved_for_website");
  });

  it("never enables ordering: availability and checkout certification are never asserted", () => {
    const b = bindRetailOffers({
      catalogueProductIds: [A],
      approvedProductIds: [A],
      priceDisplay: display([priced(A)]),
    });
    expect(canEnableRetailOrdering(offerFor(b, A).evidence)).toBe(false);
    expect(offerFor(b, A).evidence).toMatchObject({
      source: "core",
      availabilityVerified: false,
      checkoutCertified: false,
    });
  });

  it("defaults to no approval and no price when nothing is supplied", () => {
    const b = bindRetailOffers({
      catalogueProductIds: [A],
      approvedProductIds: [],
      priceDisplay: null,
    });
    expect(offerFor(b, A).price).toBeNull();
    expect(offerFor(b, A).evidence.publicationApproved).toBe(false);
  });

  it("rejects unavailable, invalid and duplicated Core prices", () => {
    const b = bindRetailOffers({
      catalogueProductIds: [A, B, C],
      approvedProductIds: [A, B, C],
      priceDisplay: display([
        { productId: A, available: false, reason: "no_price" },
        priced(B, 100, 100),
        priced(C),
        priced(C, 900, 100),
      ]),
    });
    expect(offerFor(b, A).priceBlocker).toBe("price_unavailable");
    expect(offerFor(b, B).priceBlocker).toBe("price_invalid");
    expect(offerFor(b, C).priceBlocker).toBe("price_duplicated");
    for (const id of [A, B, C]) expect(offerFor(b, id).price).toBeNull();
  });

  it("ignores a Core price for a product the catalogue did not return, and fails closed on unknown products", () => {
    const b = bindRetailOffers({
      catalogueProductIds: [A],
      approvedProductIds: [A, C],
      priceDisplay: display([priced(A), priced(C)]),
    });
    expect(b.orphanPriceProductIds).toEqual([C]);
    expect(offerFor(b, C).price).toBeNull();
    expect(offerFor(b, C).priceBlocker).toBe("not_in_catalogue");
  });

  it("matches product ids case-insensitively", () => {
    const b = bindRetailOffers({
      catalogueProductIds: [A.toUpperCase()],
      approvedProductIds: [A],
      priceDisplay: display([priced(A)]),
    });
    expect(offerFor(b, A).price).not.toBeNull();
  });
});
