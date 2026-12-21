import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SlidersHorizontal } from "lucide-react";

import { Breadcrumbs } from "@/components/oasis/breadcrumbs";
import { Chip } from "@/components/oasis/chips";
import { ProductCard } from "@/components/oasis/product-card";
import { GovernedShopBrowse } from "@/components/oasis/governed-shop-browse";
import { readGovernedPublicCatalogueSnapshot } from "@/lib/catalogue/core-public.functions";
import { EmptyState } from "@/components/oasis/states";
import { NewsletterModule } from "@/components/oasis/newsletter";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { categoriesAll as categories, dietaryOptions, occasions, products } from "@/data/catalog";
import { CAFE_LOCAL_PICKUP_CHANNEL, cafeLocalPickupStub } from "@/data/collection-families";

type ShopSearch = { category?: string; collection?: string; channel?: string };

export const Route = createFileRoute("/shop")({
  loader: async () => {
    try {
      return await readGovernedPublicCatalogueSnapshot();
    } catch {
      // Never promote fixture data to Core authority on a transport/runtime failure.
      return { status: "unavailable" as const, reason: "Core catalogue unavailable." };
    }
  },
  validateSearch: (search: Record<string, unknown>): ShopSearch => ({
    ...(typeof search["category"] === "string" ? { category: search["category"] } : {}),
    ...(typeof search["collection"] === "string" ? { collection: search["collection"] } : {}),
    ...(typeof search["channel"] === "string" ? { channel: search["channel"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Shop Baklawa & Arabic Sweets — Oasis Baklawa" },
      {
        name: "description",
        content:
          "Browse the Oasis Baklawa range: pistachio baklawa, Arabic sweets assortments and gift boxes, filtered by category and occasion.",
      },
      { property: "og:title", content: "Shop — Oasis Baklawa" },
      {
        property: "og:description",
        content: "Explore Oasis Baklawa, from signature baklawa to boxed gifting.",
      },
    ],
  }),
  component: ShopPage,
});

const sortOptions = [
  { value: "featured", label: "Featured" },
  { value: "name", label: "Name: A–Z" },
];

const PAGE_SIZE = 18;

function FilterPanel({
  categorySlug,
  setCategorySlug,
  selectedOccasions,
  toggleOccasion,
  selectedDietary,
  toggleDietary,
  onReset,
}: {
  categorySlug: string | null;
  setCategorySlug: (v: string | null) => void;
  selectedOccasions: string[];
  toggleOccasion: (v: string) => void;
  selectedDietary: string[];
  toggleDietary: (v: string) => void;
  onReset: () => void;
}) {
  return (
    <div className="space-y-10">
      <fieldset>
        <legend className="eyebrow">Category</legend>
        <ul className="mt-4 space-y-2">
          <li>
            <button
              type="button"
              onClick={() => setCategorySlug(null)}
              aria-pressed={categorySlug === null}
              className={`flex min-h-9 items-center text-[0.875rem] ${categorySlug === null ? "text-foreground" : "text-muted-foreground"}`}
            >
              All products
            </button>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => setCategorySlug(category.slug)}
                aria-pressed={categorySlug === category.slug}
                className={`flex min-h-9 items-center text-[0.875rem] ${categorySlug === category.slug ? "text-foreground" : "text-muted-foreground"}`}
              >
                {category.name}
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="eyebrow">Gifting &amp; occasion</legend>
        <ul className="mt-4 space-y-3">
          {occasions.map((occasion) => (
            <li key={occasion} className="flex items-center gap-3">
              <Checkbox
                id={`occasion-${occasion}`}
                checked={selectedOccasions.includes(occasion)}
                onCheckedChange={() => toggleOccasion(occasion)}
              />
              <Label htmlFor={`occasion-${occasion}`} className="text-[0.875rem] font-normal">
                {occasion}
              </Label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="eyebrow">Dietary</legend>
        <p className="mt-2 text-[0.75rem] text-muted-foreground">
          Confirmed against each product’s specification where published.
        </p>
        <ul className="mt-4 space-y-3">
          {dietaryOptions.map((option) => (
            <li key={option} className="flex items-center gap-3">
              <Checkbox
                id={`dietary-${option}`}
                checked={selectedDietary.includes(option)}
                onCheckedChange={() => toggleDietary(option)}
              />
              <Label htmlFor={`dietary-${option}`} className="text-[0.875rem] font-normal">
                {option}
              </Label>
            </li>
          ))}
        </ul>
      </fieldset>

      <Button
        variant="ghost"
        onClick={onReset}
        className="px-0 text-[0.8125rem] underline-offset-4 hover:underline"
      >
        Reset filters
      </Button>
    </div>
  );
}

function ShopPage() {
  const catalogue = Route.useLoaderData();
  const search = Route.useSearch();
  const [categorySlug, setCategorySlug] = useState<string | null>(search.category ?? null);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [selectedDietary, setSelectedDietary] = useState<string[]>([]);
  const [sort, setSort] = useState("featured");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const toggle = (list: string[], setList: (v: string[]) => void, value: string) =>
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const cafePickupStub = search.channel === CAFE_LOCAL_PICKUP_CHANNEL;

  const results = useMemo(() => {
    if (cafePickupStub) return [];

    const categoryId = categories.find((c) => c.slug === categorySlug)?.id;

    const filtered = products.filter((product) => {
      if (categoryId && product.categoryId !== categoryId) return false;
      if (selectedOccasions.length && !selectedOccasions.some((o) => product.occasions.includes(o)))
        return false;
      if (selectedDietary.length && !selectedDietary.every((d) => product.dietary.includes(d)))
        return false;
      return true;
    });

    const sorted = [...filtered];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [cafePickupStub, categorySlug, selectedOccasions, selectedDietary, sort]);

  const reset = () => {
    setCategorySlug(null);
    setSelectedOccasions([]);
    setSelectedDietary([]);
    setVisible(PAGE_SIZE);
  };

  const panelProps = {
    categorySlug,
    setCategorySlug,
    selectedOccasions,
    toggleOccasion: (v: string) => toggle(selectedOccasions, setSelectedOccasions, v),
    selectedDietary,
    toggleDietary: (v: string) => toggle(selectedDietary, setSelectedDietary, v),
    onReset: reset,
  };

  if (catalogue.status === "available") {
    return <GovernedShopBrowse products={catalogue.products} />;
  }

  return (
    <>
      <div className="container-oasis pt-8">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Shop" }]} />
      </div>

      <section className="container-oasis pb-10 pt-8">
        <p className="eyebrow flex items-center gap-3">
          <span className="gold-rule inline-block" aria-hidden="true" />
          The range
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl leading-tight md:text-[3rem]">
          {cafePickupStub ? cafeLocalPickupStub.label : "Baklawa, Arabic sweets and gifting"}
        </h1>
        <p className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-muted-foreground">
          {cafePickupStub
            ? cafeLocalPickupStub.description
            : "Explore baklawa, Arabic dates, chocolates, fusion sweets, nuts and boxed gifting."}
        </p>
        {cafePickupStub ? (
          <p
            className="mt-6 max-w-2xl rounded-sm border border-border bg-premium px-5 py-4 text-sm leading-relaxed text-muted-foreground"
            role="status"
          >
            Filter stub: no café SKUs are listed until Core / AI Studio publication.{" "}
            <Link to="/cafe-local-pickup" className="link-underline">
              Read the channel note
            </Link>
            .
          </p>
        ) : null}
      </section>

      <div className="container-oasis pb-8">
        <p
          className="rounded-sm border border-border bg-premium px-5 py-4 text-sm leading-relaxed text-muted-foreground"
          role="status"
        >
          Browse a sample of our range. Online ordering is currently unavailable.
        </p>
      </div>

      <section className="container-oasis pb-20">
        <div className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 pb-2 md:mx-0 md:px-0">
          <Chip active={categorySlug === null} onClick={() => setCategorySlug(null)}>
            All
          </Chip>
          {categories.map((category) => (
            <Chip
              key={category.id}
              active={categorySlug === category.slug}
              onClick={() => setCategorySlug(category.slug)}
            >
              {category.name}
            </Chip>
          ))}
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
          <aside className="hidden lg:block" aria-label="Filters">
            <FilterPanel {...panelProps} />
          </aside>

          <div className="min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-y border-border py-3">
              <p className="min-w-0 text-[0.8125rem] text-muted-foreground" aria-live="polite">
                {results.length} {results.length === 1 ? "product" : "products"}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <Sheet>
                  <SheetTrigger className="inline-flex h-10 items-center gap-2 rounded-sm border border-border px-3 text-[0.8125rem] lg:hidden">
                    <SlidersHorizontal className="size-4" /> Filters
                  </SheetTrigger>
                  <SheetContent
                    side="bottom"
                    className="max-h-[85dvh] overflow-y-auto bg-background"
                  >
                    <SheetHeader className="text-left">
                      <SheetTitle className="font-display text-xl">Filters</SheetTitle>
                    </SheetHeader>
                    <div className="pb-8 pt-6">
                      <FilterPanel {...panelProps} />
                    </div>
                  </SheetContent>
                </Sheet>

                <Select value={sort} onValueChange={setSort}>
                  <SelectTrigger
                    className="h-10 w-[10.5rem] rounded-sm border-border"
                    aria-label="Sort products"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {results.length === 0 ? (
              <div className="mt-10">
                {cafePickupStub ? (
                  <EmptyState
                    title="Café products are pending publication"
                    description="The café pickup range will appear after it is published."
                    action={
                      <Link to="/shop" search={{}} className="link-underline">
                        Browse the general range
                      </Link>
                    }
                  />
                ) : (
                  <EmptyState
                    title="Nothing matches those filters"
                    description="Clear a filter to see more of the range."
                    action={<Button onClick={reset}>Reset filters</Button>}
                  />
                )}
              </div>
            ) : (
              <>
                <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 xl:grid-cols-3">
                  {results.slice(0, visible).map((product, i) => (
                    <ProductCard key={product.id} product={product} priority={i < 3} browseOnly />
                  ))}
                </div>

                {visible < results.length ? (
                  <div className="mt-14 flex flex-col items-center gap-4">
                    <p className="text-[0.75rem] uppercase tracking-[0.14em] text-driftwood">
                      Showing {Math.min(visible, results.length)} of {results.length}
                    </p>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => setVisible((v) => v + PAGE_SIZE)}
                    >
                      Load more
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      <NewsletterModule />
    </>
  );
}
