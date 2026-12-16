import { Children, isValidElement } from "react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { PriceDisplay } from "@/components/oasis/price-display";
import type { Money } from "@/data/types";
import { formatMoney } from "@/lib/format";

const inr = (amount: number): Money => ({ amount, currency: "INR" });

/** PriceDisplay is a pure component, so its returned element tree can be inspected without rendering markup. */
const childrenOf = (props: Parameters<typeof PriceDisplay>[0]) => {
  const root = PriceDisplay(props);
  return Children.toArray((root.props as { children?: ReactNode }).children);
};

describe("PriceDisplay", () => {
  it("shows only the current price", () => {
    const children = childrenOf({ price: inr(1100) });
    expect(children).toHaveLength(1);
    const [only] = children;
    expect(isValidElement(only)).toBe(true);
    expect((only as { props: { children: unknown } }).props.children).toBe(formatMoney(inr(1100)));
  });

  it("renders no struck-through or 'reduced from' comparison price when compareAtPrice is supplied", () => {
    const children = childrenOf({ price: inr(1100), compareAtPrice: inr(1300) });
    expect(children).toHaveLength(1);
    const [only] = children;
    expect((only as { props: { children: unknown } }).props.children).toBe(formatMoney(inr(1100)));
  });
});
