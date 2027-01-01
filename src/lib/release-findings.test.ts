import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SiteHeader } from "@/components/layout/site-header";
import { NewsletterModule } from "@/components/oasis/newsletter";
import { products } from "@/data/catalog";
import { boxEnquiry, productEnquiry } from "@/lib/enquiry-draft";
import { Route as BuildAGift } from "@/routes/build-a-gift";
import { Route as BuildYourBox } from "@/routes/build-your-box";
import { Route as Cart } from "@/routes/cart";
import { Route as Checkout } from "@/routes/checkout";
import { Route as ProductRoute } from "@/routes/product.$slug";
import { Route as Rewards } from "@/routes/rewards";

const product = products[0]!;

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useLoaderData: () => ({ product }),
  }),
  Link: ({
    children,
    to,
    search,
  }: {
    children: ReactNode;
    to: string;
    search?: Record<string, string>;
  }) =>
    createElement(
      "a",
      { href: search ? `${to}?${new URLSearchParams(search).toString()}` : to },
      children,
    ),
  useNavigate: vi.fn(),
  notFound: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: vi.fn(() => vi.fn()) }));
vi.mock("@/lib/commerce.functions", () => ({ placeOrder: vi.fn(), priceCart: vi.fn() }));
vi.mock("@/lib/leads.functions", () => ({ submitLead: vi.fn(), LEAD_KINDS: ["contact"] }));
vi.mock("@/lib/store", () => ({
  cartSubtotal: vi.fn(),
  resolveLines: vi.fn(() => []),
  useShop: () => ({
    lines: [],
    wishlist: [],
    cartCount: 0,
    isWishlisted: () => false,
    toggleWishlist: vi.fn(),
    addToCart: vi.fn(),
    setCartOpen: vi.fn(),
    setGift: vi.fn(),
    setQuantity: vi.fn(),
    removeLine: vi.fn(),
    clearCart: vi.fn(),
    gift: { message: "", concealInvoice: false },
  }),
}));

const page = (route: { options: { component?: unknown } }) =>
  renderToStaticMarkup(createElement(route.options.component as ComponentType));

const SRC = join(__dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.tsx?$/.test(name) && !name.includes(".test.") ? [full] : [];
  });

describe("G3-13: no internal or demonstrator wording on customer pages", () => {
  it("keeps build jargon out of routes, components and site content", () => {
    const jargon =
      /demonstrator|design preview|pending publication|Oasis Core|Core[- ]authoritative|authoritative (Oasis|retail|Core)|AI Studio (publication|\.)|from AI Studio|governed (Core|catalogue)|approved Core|(until|pending) Core/i;
    const offenders = ["routes", "components", "data"]
      .flatMap((dir) => files(join(SRC, dir)))
      .flatMap(
        (file) =>
          readFileSync(file, "utf8")
            .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|^import [\s\S]*?;$/gm, "")
            // JSX wraps sentences over several lines, so match against the joined text.
            .replace(/\s+/g, " ")
            .match(new RegExp(jargon, "gi"))
            ?.map((found) => `${file.slice(SRC.length + 1)}: ${found}`) ?? [],
      );
    expect(offenders).toEqual([]);
  });
});

describe("P0-03: product page while ordering is off", () => {
  it("offers an enquiry for this product and hides the unsendable gift fields", () => {
    const html = page(ProductRoute);
    expect(html).toContain("Enquire about this box");
    expect(html).toContain(`href="/contact?product=${product.slug}`);
    expect(html).toContain("Online ordering is not open yet");
    expect(html).not.toContain("Gift card message");
    expect(html).not.toContain("<textarea");
  });
});

describe("P0-04: no bag or checkout while ordering is off", () => {
  it("has no bag button in the header", () => {
    expect(renderToStaticMarkup(createElement(SiteHeader))).not.toContain('aria-label="Bag');
  });

  it.each([
    ["cart", Cart],
    ["checkout", Checkout],
  ])("%s says so plainly and points to an enquiry", (_name, route) => {
    const html = page(route);
    expect(html).toContain("Online ordering is not open yet");
    expect(html).toContain('href="/contact"');
    expect(html).not.toContain('href="/cart"');
    expect(html).not.toContain('href="/checkout"');
  });

  it.each([
    ["build-your-box", BuildYourBox],
    ["build-a-gift", BuildAGift],
  ])("%s ends in an enquiry, not a dead order button", (_name, route) => {
    const html = page(route);
    expect(html).toContain("Send this selection as an enquiry");
    expect(html).not.toMatch(/(Gift o|O)rdering unavailable/);
  });

  it.each(["business.tsx", "corporate.tsx"])("%s has no dead sign-in button", (name) => {
    expect(readFileSync(join(SRC, "routes", name), "utf8")).not.toMatch(
      /sign[- ]?in[^<]{0,20}coming soon/i,
    );
  });

  it("carries the whole selection into the enquiry text", () => {
    const text = boxEnquiry({
      box: "Classic box",
      items: [{ name: "Pistachio", count: 2 }],
      finishes: ["Ribbon: Olive"],
      message: "Eid Mubarak",
    });
    for (const part of ["Classic box", "2 × Pistachio", "Ribbon: Olive", "Eid Mubarak"]) {
      expect(text).toContain(part);
    }
  });

  it("names the product and pack in a product enquiry", () => {
    const text = productEnquiry(product.slug, product.variants[0]!.id);
    expect(text).toContain(product.name);
    expect(text).toContain(product.variants[0]!.label);
    expect(productEnquiry("no-such-product")).toBe("");
  });
});

describe("P0-05: no sign-up form without a receiver", () => {
  it("renders no newsletter form", () => {
    expect(renderToStaticMarkup(createElement(NewsletterModule))).toBe("");
  });

  it("renders no rewards form and says membership is not open", () => {
    const html = page(Rewards);
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Register interest");
    expect(html).not.toContain("Register your interest");
    expect(html).toContain("not open yet");
  });
});

describe("G4-04: local environment file", () => {
  it("is not tracked", () => {
    expect(execFileSync("git", ["ls-files", ".env"], { encoding: "utf8" }).trim()).toBe("");
  });
});
