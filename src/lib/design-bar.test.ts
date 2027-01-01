import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("champagne gold buttons", () => {
  it("keeps the label readable on every stop of the gradient", () => {
    const css = read("src/styles.css");
    const text = /--button-ink:\s*(#[0-9a-f]{6})/i.exec(css)?.[1] ?? "";
    const gradient = /--button-gold:\s*linear-gradient\(([^;]+)\);/i.exec(css)?.[1] ?? "";
    const stops = gradient.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(stops.length).toBeGreaterThan(2);
    expect(text).toBe("#28231c");
    for (const stop of css
      .match(/--button-gold[a-z-]*:\s*linear-gradient\([^;]+;/g)!
      .join()
      .match(/#[0-9a-f]{6}/gi)!)
      expect(contrast(text, stop)).toBeGreaterThanOrEqual(4.5);
  });

  it("is the main button style, with glass for secondary ones", () => {
    const button = read("src/components/ui/button.tsx");
    expect(button).toMatch(/default:\s*"btn-gold /);
    expect(button).toMatch(/outline:\s*"btn-glass /);
  });
});

describe("mobile bottom navigation", () => {
  it("is mounted and reaches shop, gifting, box builder and enquiry", () => {
    expect(read("src/routes/__root.tsx")).toContain("<BottomNav />");
    const nav = read("src/components/layout/bottom-nav.tsx");
    for (const to of ['"/"', '"/shop"', '"/gifting"', '"/build-your-box"', '"/contact"']) {
      expect(nav).toContain(to);
    }
    expect(nav).toContain("lg:hidden");
  });

  it("does not cover the purchase bar or the privacy banner", () => {
    for (const file of [
      "src/routes/product.$slug.tsx",
      "src/components/oasis/consent-banner.tsx",
    ]) {
      expect(read(file)).toContain("bottom-[var(--bottom-nav-h)]");
    }
  });
});

describe("phone recording findings", () => {
  it("shows the privacy banner alone, not stacked on the bottom bar", () => {
    expect(read("src/components/oasis/consent-banner.tsx")).toContain("data-consent-banner");
    expect(read("src/components/layout/bottom-nav.tsx")).toContain("data-bottom-nav");
    const css = read("src/styles.css");
    expect(css).toContain(":root:has([data-consent-banner])");
    expect(css).toMatch(/\[data-bottom-nav\]\s*{\s*display:\s*none/);
  });

  it("does not repeat the hero headline further down the home page", () => {
    expect(read("src/routes/index.tsx")).not.toContain("Layered by hand, finished with restraint");
  });
});

describe("reference blend: retail structure with the gold theme", () => {
  it("keeps every gold headline stop readable on the canvas", () => {
    const css = read("src/styles.css");
    const stops =
      /--gold-headline:\s*linear-gradient\(([^;]+)\);/i.exec(css)?.[1]?.match(/#[0-9a-f]{6}/gi) ??
      [];
    expect(stops.length).toBeGreaterThan(1);
    for (const stop of stops) expect(contrast("#fbf9f6", stop)).toBeGreaterThanOrEqual(4.5);
  });

  it("accents the hero and section headlines", () => {
    expect(read("src/components/home/hero.tsx")).toContain("gold-accent");
    expect(read("src/components/oasis/section-heading.tsx")).toContain("gold-accent");
  });

  it("puts the category rail straight under the hero", () => {
    expect(read("src/routes/index.tsx")).toMatch(/<Hero \/>\s*<CategoryRail \/>/);
  });
});

describe("product photographs", () => {
  it("are shown square, so square product shots are not cut at the sides", () => {
    for (const file of [
      "src/components/oasis/product-card.tsx",
      "src/components/oasis/states.tsx",
      "src/routes/product.$slug.tsx",
    ]) {
      const source = read(file);
      expect(source).toContain("aspect-square");
      expect(source).not.toContain("aspect-[4/5]");
    }
  });
});
