import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { brandMedia } from "@/data/brand";

export function Hero() {
  return (
    <section className="relative border-b border-border bg-background">
      <figure className="relative lg:absolute lg:inset-y-0 lg:right-0 lg:w-[58%]">
        <img
          src={brandMedia.hero.src}
          alt={brandMedia.hero.alt}
          width={1408}
          height={1600}
          fetchPriority="high"
          decoding="async"
          className="aspect-[4/3] w-full object-cover sm:aspect-[2/1] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent lg:inset-y-0 lg:right-auto lg:h-auto lg:w-40 lg:bg-gradient-to-r"
        />
        <figcaption className="absolute bottom-4 right-4 rounded-full bg-background/90 px-4 py-2 text-[0.75rem] uppercase tracking-[0.14em] text-driftwood">
          The Signature Collection
        </figcaption>
      </figure>
      <div className="container-oasis relative pb-10 pt-6 lg:flex lg:min-h-[38rem] lg:items-center lg:py-20">
        <div className="max-w-xl lg:max-w-[36%]">
          <p className="eyebrow flex items-center gap-3">
            <span className="gold-rule inline-block" aria-hidden="true" />
            Baklawa &amp; Arabic sweets
          </p>
          <h1 className="mt-5 text-[2.25rem] leading-[1.1] sm:text-5xl lg:text-[3.5rem]">
            Layered by hand, finished with <span className="gold-accent">restraint</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
            Fine filo, clarified butter and generous pistachio. Made in small batches and boxed with
            the care the occasion deserves.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link to="/shop">Shop the collection</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/about">Discover Oasis</Link>
            </Button>
          </div>
          <dl className="mt-12 grid max-w-md grid-cols-2 gap-6 border-t border-border pt-8">
            <div>
              <dt className="eyebrow">Made</dt>
              <dd className="mt-2 text-[0.875rem] text-muted-foreground">In small daily batches</dd>
            </div>
            <div>
              <dt className="eyebrow">Presented</dt>
              <dd className="mt-2 text-[0.875rem] text-muted-foreground">
                Gift-ready across the range
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
