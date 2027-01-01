import { createFileRoute, Link } from "@tanstack/react-router";

import { Hero } from "@/components/home/hero";
import { SectionHeading } from "@/components/oasis/section-heading";
import { ProductCard } from "@/components/oasis/product-card";
import { TrustStrip } from "@/components/oasis/trust-strip";
import { Button } from "@/components/ui/button";
import { brandMedia } from "@/data/brand";
import { bestSellers } from "@/data/catalog";
import { homeEntrances } from "@/data/departments";
import { toLink } from "@/lib/routes";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Oasis Baklawa — Baklawa, Arabic Sweets & Luxury Gifting" },
      {
        name: "description",
        content:
          "Baklawa, Arabic dates, chocolates and luxury gifting from Oasis Baklawa, made at our own unit in Kirti Nagar, New Delhi. Shop gifts by occasion or build your own box.",
      },
      { property: "og:title", content: "Oasis Baklawa — Baklawa & Luxury Gifting" },
      {
        property: "og:description",
        content: "Baklawa and Arabic sweets made in small batches and boxed for gifting.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: brandMedia.hero.src },
      { name: "twitter:image", content: brandMedia.hero.src },
    ],
  }),
  component: HomePage,
});

const giftShortcuts = [
  { label: "Festive", to: "/luxury-gifts?occasion=Festive" },
  { label: "Wedding & mehendi", to: "/wedding-gifting" },
  { label: "Corporate", to: "/corporate" },
  { label: "Family & friends", to: "/luxury-gifts?recipient=family-friends" },
  { label: "Host / thank you", to: "/luxury-gifts?recipient=host-thank-you" },
  { label: "Not sure yet", to: "/gift-finder" },
];

function HomePage() {
  return (
    <>
      <Hero />

      {/* Best sellers */}
      <section className="border-t border-border bg-utility">
        <div className="container-oasis section-y">
          <SectionHeading
            eyebrow="Best sellers"
            title="What leaves the kitchen first"
            action={
              <Button asChild variant="outline">
                <Link to="/shop">Shop all</Link>
              </Button>
            }
          />
          <p className="mt-4 text-sm text-muted-foreground">
            Browse a sample of the Oasis range. Live prices and online ordering are currently
            unavailable.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {bestSellers.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Find your perfect gift */}
      <section className="border-t border-border bg-premium">
        <div className="container-oasis section-y">
          <SectionHeading
            eyebrow="Find your perfect gift"
            title="Start with the occasion"
            intro="Tell us who it is for and we will narrow the range to the formats that suit."
            action={
              <Button asChild variant="outline">
                <Link to="/luxury-gifts">All luxury gifts</Link>
              </Button>
            }
          />
          <ul className="mt-10 flex flex-wrap gap-3">
            {giftShortcuts.map((shortcut) => (
              <li key={shortcut.label}>
                <Link
                  {...toLink(shortcut.to)}
                  className="inline-flex min-h-11 items-center rounded-sm border border-border bg-background px-5 text-[0.8125rem] uppercase tracking-[0.12em] text-foreground transition-colors hover:border-gold"
                >
                  {shortcut.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Shop by category — six entrances only */}
      <section className="container-oasis section-y">
        <SectionHeading eyebrow="Shop by category" title="Six ways into the range" />
        <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-3">
          {homeEntrances.map((entrance) => (
            <li key={entrance.label}>
              <Link {...toLink(entrance.to)} className="group block">
                <div className="overflow-hidden rounded-sm bg-premium">
                  <div className="aspect-[4/3]">
                    <img
                      src={entrance.image.src}
                      alt={entrance.image.alt}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                </div>
                <h3 className="mt-4 font-display text-lg">{entrance.label}</h3>
                <p className="mt-1 text-[0.8125rem] text-muted-foreground">{entrance.note}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <TrustStrip />

      {/* Enquiry: the one thing a visitor can do while online ordering is off */}
      <section className="container-oasis section-y text-center">
        <h2 className="text-3xl leading-tight md:text-[2.5rem]">Ask about a box</h2>
        <p className="mx-auto mt-4 max-w-xl text-[0.9375rem] text-muted-foreground">
          Tell us what you would like and we will reply with price and availability.
        </p>
        <Button asChild className="mt-6">
          <Link to="/contact">Send an enquiry</Link>
        </Button>
      </section>
    </>
  );
}
