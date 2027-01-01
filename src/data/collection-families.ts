import { brandMedia, familyMedia, productMedia } from "./brand";
import type { Collection } from "./types";

/**
 * Design-led collection families from the Oasis catalogue programme.
 * Metadata only — no fabricated SKUs, prices or stock. Product membership
 * arrives only after Core / AI Studio publication approval.
 */

const pending = {
  publicationStatus: "pending-core-publication" as const,
};

export const designCollectionFamilies: Collection[] = [
  {
    id: "col-arabesque",
    slug: "arabesque",
    name: "Arabesque",
    kicker: "Design family",
    description: "Arabesque presentation chests and boxes. The range will be listed here soon.",
    image: familyMedia.chocolates,
    ...pending,
  },
  {
    id: "col-bandhej",
    slug: "bandhej",
    name: "Bandhej",
    kicker: "Design family",
    description: "Bandhej gifting line. Photographs and the full range will follow.",
    image: brandMedia.giftBanner,
    ...pending,
  },
  {
    id: "col-jodhpur",
    slug: "jodhpur",
    name: "Jodhpur",
    kicker: "Design family",
    description: "Jodhpur family assortment. Not listed for sale until publication is certified.",
    image: productMedia["rosello-25"] ?? familyMedia.baklawa,
    ...pending,
  },
  {
    id: "col-jali",
    slug: "jali",
    name: "Jali",
    kicker: "Design family",
    description: "Jali motif packaging line. Pending catalogue structure from Mission Control.",
    image: familyMedia.baklawa,
    ...pending,
  },
  {
    id: "col-khatamband",
    slug: "khatamband",
    name: "Khatamband",
    kicker: "Design family",
    description: "Khatamband wood-inlay presentation. Metadata scaffold only — no live offers.",
    image: productMedia["crownmate"] ?? brandMedia.giftBanner,
    ...pending,
  },
];

export const isCollectionPublished = (collection: Collection) =>
  (collection.publicationStatus ?? "live") === "live";

/** ~183 ready snacks / street café SKUs — separated from bulk catalogue until Core taxonomy ships. */
export const CAFE_LOCAL_PICKUP_CHANNEL = "cafe-local-pickup" as const;

export const cafeLocalPickupStub = {
  id: CAFE_LOCAL_PICKUP_CHANNEL,
  label: "Cafe & Local Pickup",
  description:
    "Ready snacks and café counter items for local pickup. The counter menu is not listed online yet.",
  publicationStatus: "pending-core-publication" as const,
};
