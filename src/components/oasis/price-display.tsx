import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Money } from "@/data/types";

type Props = {
  price: Money;
  /**
   * Accepted for catalogue-contract compatibility but intentionally never rendered: the Quiet Arabian Luxury
   * system shows one honest price and no discount-slashed (struck-through) comparison pricing.
   */
  compareAtPrice?: Money;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizes = {
  sm: "text-sm",
  md: "text-[0.9375rem]",
  lg: "text-xl",
};

export function PriceDisplay({ price, size = "md", className }: Props) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-baseline gap-2 font-medium tabular-nums",
        sizes[size],
        className,
      )}
    >
      <span className="text-foreground">{formatMoney(price)}</span>
    </p>
  );
}
