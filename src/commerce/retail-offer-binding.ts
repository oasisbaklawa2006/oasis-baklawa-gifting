/**
 * WA-15: binds Core's governed public catalogue (CONNECT-2) to Core's retail price display, producing per-product
 * RetailOfferEvidence. It invents nothing: price comes only from a Core `price-display` answer, catalogue identity only from
 * the sanitized CONNECT-2 projection, and website approval only from an explicit approved-product list (a Core row is not
 * automatic publication, see docs/CORE_CONNECT2_GIFTING_HANDOFF.md). Availability and checkout certification are never
 * asserted here: Core order creation reports stockReservationEnforced=false and the payment launch hold stays on, so
 * `canEnableRetailOrdering` is false for every bound offer.
 */
import type { RetailPriceDisplay } from "./retail-checkout-client";
import {
  canDisplayLiveRetailPrice,
  type RetailOfferEvidence,
} from "../lib/catalogue/retail-offer-policy";

export type BoundRetailOffer = {
  productId: string;
  evidence: RetailOfferEvidence;
  /** Present only when Core verified a GST-inclusive price for this exact product. */
  price: { unitPriceInclusive: number; taxIncludedPerUnit: number } | null;
  /** Why no live price is shown, when it is not. */
  priceBlocker:
    | "not_in_catalogue"
    | "not_approved_for_website"
    | "price_unavailable"
    | "price_invalid"
    | "price_duplicated"
    | null;
};

export type RetailOfferBinding = {
  offers: ReadonlyMap<string, BoundRetailOffer>;
  /** Core returned a price for a product the catalogue projection does not contain; it is never shown. */
  orphanPriceProductIds: readonly string[];
};

const validPrice = (unit: number, tax: number) =>
  Number.isFinite(unit) && Number.isFinite(tax) && unit > 0 && tax >= 0 && tax < unit;

export function bindRetailOffers(input: {
  catalogueProductIds: readonly string[];
  approvedProductIds: readonly string[];
  priceDisplay: RetailPriceDisplay | null;
}): RetailOfferBinding {
  const catalogue = new Set(input.catalogueProductIds.map((id) => id.toLowerCase()));
  const approved = new Set(input.approvedProductIds.map((id) => id.toLowerCase()));
  const byProduct = new Map<string, RetailPriceDisplay["items"]>();
  for (const item of input.priceDisplay?.items ?? []) {
    const key = item.productId.toLowerCase();
    byProduct.set(key, [...(byProduct.get(key) ?? []), item]);
  }

  const offers = new Map<string, BoundRetailOffer>();
  for (const productId of catalogue) {
    const entries = byProduct.get(productId) ?? [];
    const inApproved = approved.has(productId);
    let price: BoundRetailOffer["price"] = null;
    let priceBlocker: BoundRetailOffer["priceBlocker"] = null;
    const only = entries.length === 1 ? entries[0] : undefined;
    if (!inApproved) priceBlocker = "not_approved_for_website";
    else if (entries.length > 1) priceBlocker = "price_duplicated";
    else if (!only || only.available === false) priceBlocker = "price_unavailable";
    else if (!validPrice(only.unitPriceInclusive, only.taxIncludedPerUnit))
      priceBlocker = "price_invalid";
    else
      price = {
        unitPriceInclusive: only.unitPriceInclusive,
        taxIncludedPerUnit: only.taxIncludedPerUnit,
      };

    const evidence: RetailOfferEvidence = {
      source: "core",
      publicationApproved: inApproved,
      priceVerified: price !== null,
      availabilityVerified: false,
      checkoutCertified: false,
    };
    offers.set(productId, {
      productId,
      evidence,
      price: canDisplayLiveRetailPrice(evidence) ? price : null,
      priceBlocker,
    });
  }
  const orphanPriceProductIds = [...byProduct.keys()].filter((id) => !catalogue.has(id)).sort();
  return { offers, orphanPriceProductIds };
}

/** Fail-closed lookup: a product Core's catalogue did not return has no offer. */
export function offerFor(binding: RetailOfferBinding, productId: string): BoundRetailOffer {
  return (
    binding.offers.get(productId.toLowerCase()) ?? {
      productId,
      evidence: {
        source: "core",
        publicationApproved: false,
        priceVerified: false,
        availabilityVerified: false,
        checkoutCertified: false,
      },
      price: null,
      priceBlocker: "not_in_catalogue",
    }
  );
}
