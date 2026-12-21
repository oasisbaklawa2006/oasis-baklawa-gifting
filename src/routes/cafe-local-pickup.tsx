import { createFileRoute, Link } from "@tanstack/react-router";

import { Breadcrumbs } from "@/components/oasis/breadcrumbs";
import { EmptyState } from "@/components/oasis/states";
import { Button } from "@/components/ui/button";
import { cafeLocalPickupStub, CAFE_LOCAL_PICKUP_CHANNEL } from "@/data/collection-families";

export const Route = createFileRoute("/cafe-local-pickup")({
  head: () => ({
    meta: [
      { title: `${cafeLocalPickupStub.label} — Oasis Baklawa` },
      {
        name: "description",
        content:
          "Café counter and local pickup range. Governed catalogue publication pending — browse-only placeholder.",
      },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
  component: CafeLocalPickupPage,
});

function CafeLocalPickupPage() {
  return (
    <div className="container-oasis py-10 md:py-14">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Shop", to: "/shop" },
          { label: cafeLocalPickupStub.label },
        ]}
      />
      <div className="mt-12">
        <EmptyState
          title={cafeLocalPickupStub.label}
          description={cafeLocalPickupStub.description}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline">
                <Link to="/shop" search={{ channel: CAFE_LOCAL_PICKUP_CHANNEL }}>
                  Shop filter (stub)
                </Link>
              </Button>
              <Button asChild>
                <Link to="/shop">Browse the published range</Link>
              </Button>
            </div>
          }
        />
      </div>
      <p className="mx-auto mt-8 max-w-lg text-center text-xs text-muted-foreground">
        Pending Core / AI Studio publication. No SKUs, prices or pickup promises are shown.
      </p>
    </div>
  );
}
