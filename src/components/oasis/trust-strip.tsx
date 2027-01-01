import { Box, Gift, Layers, Leaf } from "lucide-react";

import { trustPoints } from "@/data/site";

const icons = [Layers, Leaf, Box, Gift];

export function TrustStrip() {
  return (
    <section aria-label="Why Oasis Baklawa" className="border-y border-border bg-premium">
      <div className="container-oasis grid gap-x-8 gap-y-8 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:py-12">
        {trustPoints.map((point, index) => {
          const Icon = icons[index % icons.length] ?? Gift;
          return (
            <div key={point.title} className="min-w-0">
              <span className="grid size-12 place-items-center rounded-full border border-gold/60 bg-background text-gold-text">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg">{point.title}</h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted-foreground">
                {point.detail}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
