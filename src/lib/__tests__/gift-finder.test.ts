import { describe, expect, it } from "vitest";

import {
  briefFromSearch,
  BUDGETS,
  briefToSearch,
  eligibleProducts,
  entryPrice,
  recommendGifts,
} from "@/lib/gift-finder";

describe("gift finder", () => {
  it("never recommends unapproved placeholder records", () => {
    expect(eligibleProducts({}).every((product) => !product.isMock)).toBe(true);
  });

  it("returns a deterministic, ranked, bounded result set", () => {
    const brief = { occasion: "corporate", recipient: "client", budget: "3000-6000" } as const;
    const first = recommendGifts(brief, 4);
    const second = recommendGifts(brief, 4);
    expect(first.length).toBeLessThanOrEqual(4);
    expect(first.map((r) => r.product.id)).toEqual(second.map((r) => r.product.id));
    expect(first[0]!.score).toBeGreaterThanOrEqual(first[first.length - 1]!.score);
  });

  it("filters out products without a verified claim when one is required", () => {
    const filtered = eligibleProducts({ requiredClaims: ["definitely-not-a-real-claim"] });
    expect(filtered).toHaveLength(0);
  });

  it("never suggests a gift above the chosen budget", () => {
    for (const { key, max } of BUDGETS) {
      const brief = { occasion: "festive", recipient: "family", budget: key } as const;
      for (const { product } of recommendGifts(brief, 50)) {
        expect(entryPrice(product)).toBeLessThanOrEqual(max);
      }
    }
  });

  it("suggests only gifts of the chosen taste", () => {
    const names = recommendGifts({ occasion: "wedding", preference: "dates" }).map(
      ({ product }) => product.name,
    );
    expect(names).toEqual(["Stuffed Date Selection"]);
  });

  it("suggests nothing rather than a different taste", () => {
    expect(recommendGifts({ occasion: "wedding", preference: "chocolate" })).toEqual([]);
  });

  it("round-trips brief state through URL search params", () => {
    const brief = { occasion: "festive", preference: "baklawa" } as const;
    expect(briefFromSearch(briefToSearch(brief))).toEqual(brief);
    expect(briefFromSearch({ occasion: "bogus" })).toEqual({});
  });
});
