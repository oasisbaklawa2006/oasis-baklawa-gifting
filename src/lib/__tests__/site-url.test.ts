import { afterEach, describe, expect, it, vi } from "vitest";

import {
  canonicalLinks,
  hasBuildTimeSiteOrigin,
  isIndexableSitePath,
  normalizePath,
  publicSeoSitemapUrl,
  sitemapEntryUrl,
  siteUrl,
} from "../site-url";

describe("normalizePath", () => {
  it("keeps the root path", () => {
    expect(normalizePath("/")).toBe("/");
  });

  it("adds a leading slash and strips trailing slashes", () => {
    expect(normalizePath("shop/")).toBe("/shop");
  });

  it("collapses duplicate slashes and preserves the query", () => {
    expect(normalizePath("/search//results/?q=baklawa")).toBe("/search/results?q=baklawa");
  });
});

describe("siteUrl", () => {
  it("falls back to a root-relative path rather than inventing a domain", () => {
    expect(siteUrl("/about")).toBe("/about");
  });

  it("uses the request origin when one is supplied", () => {
    expect(siteUrl("/about/", "https://example.test/anything")).toBe("https://example.test/about");
  });
});

describe("canonicalLinks", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("emits no canonical when no approved origin is configured at build time", () => {
    vi.stubEnv("VITE_SITE_URL", "");
    expect(canonicalLinks("/about")).toEqual([]);
  });

  it("never derives a canonical from a runtime-only SITE_URL (the client bundle cannot see it)", () => {
    vi.stubEnv("VITE_SITE_URL", "");
    vi.stubEnv("SITE_URL", "https://runtime-only.example.invalid");
    expect(canonicalLinks("/about")).toEqual([]);
  });

  it("emits exactly one absolute canonical on the approved origin", () => {
    vi.stubEnv("VITE_SITE_URL", "https://approved.example.invalid/");
    expect(canonicalLinks("/about")).toEqual([
      { rel: "canonical", href: "https://approved.example.invalid/about" },
    ]);
  });

  it("normalises the path and excludes query strings and fragments", () => {
    vi.stubEnv("VITE_SITE_URL", "https://approved.example.invalid");
    expect(canonicalLinks("/shop//?q=baklawa#top")[0]?.href).toBe(
      "https://approved.example.invalid/shop",
    );
    expect(canonicalLinks("/")[0]?.href).toBe("https://approved.example.invalid/");
    expect(canonicalLinks("collections/signature/")[0]?.href).toBe(
      "https://approved.example.invalid/collections/signature",
    );
  });

  it("ignores an unparseable origin instead of emitting a broken canonical", () => {
    vi.stubEnv("VITE_SITE_URL", "http://");
    expect(canonicalLinks("/about")).toEqual([]);
  });

  it("rejects non-HTTP origins instead of generating a null canonical", () => {
    vi.stubEnv("VITE_SITE_URL", "file:///tmp/site");
    expect(canonicalLinks("/about")).toEqual([]);
  });

  it("does not generate canonicals for personal, noindex or unapproved product routes", () => {
    vi.stubEnv("VITE_SITE_URL", "https://approved.example.invalid");
    for (const route of [
      "/account",
      "/admin/status",
      "/cart",
      "/checkout",
      "/restore-cart?token=synthetic-private-token",
      "/search?q=synthetic-query",
      "/shipping",
      "/track-order",
      "/wishlist",
      "/order/SYNTHETIC-PRIVATE-REFERENCE",
      "/order/SYNTHETIC-PRIVATE-REFERENCE/",
      "/product/unapproved-fixture",
    ]) {
      expect(canonicalLinks(route)).toEqual([]);
    }
    expect(canonicalLinks("/shop")).toEqual([
      { rel: "canonical", href: "https://approved.example.invalid/shop" },
    ]);
    expect(canonicalLinks("/collections/signature")).toEqual([
      { rel: "canonical", href: "https://approved.example.invalid/collections/signature" },
    ]);
  });
});

describe("shared SEO sitemap indexability", () => {
  it("excludes existing noindex personal, search, order and fixture product routes", () => {
    for (const path of [
      "/account",
      "/admin/status",
      "/cart",
      "/checkout",
      "/restore-cart?token=private-synthetic-token",
      "/search?q=gift",
      "/shipping",
      "/track-order",
      "/wishlist",
      "/order/PRIVATE-ORDER",
      "/order/PRIVATE-ORDER/",
      "/product/fixture-baklawa",
    ]) {
      expect(isIndexableSitePath(path)).toBe(false);
    }
  });

  it("retains publicly indexable shop, collections and editorial routes", () => {
    for (const path of ["/", "/shop", "/collections/signature", "/journal", "/about"]) {
      expect(isIndexableSitePath(path)).toBe(true);
    }
  });

  it("excludes pending café pickup and fixture product routes from the sitemap index", () => {
    expect(isIndexableSitePath("/cafe-local-pickup")).toBe(false);
  });
});

describe("SEO publication guards", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("omits sitemap and robots URLs without a build-time origin", () => {
    vi.stubEnv("VITE_SITE_URL", "");
    expect(hasBuildTimeSiteOrigin()).toBe(false);
    expect(publicSeoSitemapUrl()).toBeNull();
    expect(sitemapEntryUrl("/shop")).toBeNull();
    vi.stubEnv("SITE_URL", "https://runtime-only.example.invalid");
    const preview = "https://preview.example.invalid/shop";
    expect(publicSeoSitemapUrl(preview)).toBeNull();
    expect(sitemapEntryUrl("/shop", preview)).toBeNull();
  });

  it("emits absolute sitemap entries on the approved build-time origin", () => {
    vi.stubEnv("VITE_SITE_URL", "https://approved.example.invalid");
    expect(hasBuildTimeSiteOrigin()).toBe(true);
    expect(publicSeoSitemapUrl("https://preview.example.invalid")).toBe(
      "https://approved.example.invalid/sitemap.xml",
    );
    expect(sitemapEntryUrl("/shop", "https://preview.example.invalid")).toBe(
      "https://approved.example.invalid/shop",
    );
    expect(sitemapEntryUrl("/shop")).toBe("https://approved.example.invalid/shop");
    expect(sitemapEntryUrl("/cafe-local-pickup")).toBeNull();
  });
});
