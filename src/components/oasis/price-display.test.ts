import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PriceDisplay } from "@/components/oasis/price-display";
import type { Money } from "@/data/types";

const inr = (amount: number): Money => ({ amount, currency: "INR" });

describe("PriceDisplay", () => {
  it("shows the single current price", () => {
    const html = renderToStaticMarkup(createElement(PriceDisplay, { price: inr(1100) }));
    expect(html).toContain("1,100");
  });

  it("never renders a struck-through or 'reduced from' comparison price", () => {
    const html = renderToStaticMarkup(
      createElement(PriceDisplay, { price: inr(1100), compareAtPrice: inr(1300) }),
    );
    expect(html).toContain("1,100");
    expect(html).not.toContain("1,300");
    expect(html).not.toContain("line-through");
    expect(html).not.toContain("reduced from");
  });
});
