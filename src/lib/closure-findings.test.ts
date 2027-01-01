import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { productMedia } from "@/data/brand";
import { products } from "@/data/catalog";

const read = (path: string) => readFileSync(path, "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !name.includes(".test.") ? [path] : [];
  });

describe("no developer wording reaches customers", () => {
  it("has no build, stub or placeholder notes in pages or content", () => {
    const wording = /in this build|\(stub\)|\(placeholder\)|shown at checkout\.|to be added/i;
    const found = ["src/routes", "src/components", "src/data"].flatMap(files).flatMap((path) =>
      read(path)
        .split("\n")
        .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line) && wording.test(line))
        .map((line) => `${path}: ${line.trim()}`),
    );
    expect(found).toEqual([]);
  });
});

describe("no false order messages while online ordering is off", () => {
  it.each([
    ["src/routes/order.$reference.tsx", "onlineOrderingOpen"],
    ["src/routes/account.tsx", '"Guest checkout"'],
    ["src/routes/restore-cart.tsx", "OrderingClosed"],
    ["src/routes/track-order.tsx", "used on the order"],
  ])("%s is aware that ordering is closed", (path, marker) => {
    const source = read(path);
    if (marker === '"Guest checkout"') {
      expect(source).toMatch(/onlineOrderingOpen\s*\?\s*\[?\s*\{[^}]*"Guest checkout"/);
    } else {
      expect(source).toContain(marker);
    }
  });
});

describe("secondary text contrast", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const v = parseInt(hex.slice(at, at + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it("keeps driftwood at 4.5:1 or better on the cream surfaces", () => {
    const colour = /--driftwood: (#[0-9a-f]{6});/i.exec(read("src/styles.css"))?.[1] ?? "";
    expect(colour).not.toBe("");
    const ratio = (luminance("#f6f4ee") + 0.05) / (luminance(colour) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});

describe("stand-in photography is declared", () => {
  it("marks exactly the products without a photograph of their own", () => {
    for (const product of products) {
      expect(Boolean(product.representativePhoto), product.slug).toBe(!productMedia[product.slug]);
    }
  });

  it("says so on the card and the product page", () => {
    expect(read("src/components/oasis/product-card.tsx")).toContain("Representative photo");
    expect(read("src/routes/product.$slug.tsx")).toContain("Representative photo");
  });
});

describe("Home page keeps the imagery the owner asked for", () => {
  it("shows collections, craft, production and journal, and offers an enquiry", () => {
    const home = read("src/routes/index.tsx");
    for (const section of [
      "CollectionCard",
      "brandMedia.craft",
      "brandMedia.factory",
      "ArticleCard",
    ]) {
      expect(home).toContain(section);
    }
    expect(home).toContain('to="/contact"');
  });
});

describe("shared Appverse colour values", () => {
  const styles = read("src/styles.css");

  it.each([
    ["--canvas", "#fbf9f6"],
    ["--espresso", "#28231c"],
    ["--driftwood", "#685f54"],
    ["--muted-foreground", "#685f54"],
    ["--hairline", "#ded2c1"],
    ["--earth", "#5a3e2b"],
    ["--gold", "#b38c4e"],
    ["--gold-text", "#7a5a17"],
    ["--destructive", "#a33a32"],
    ["--success", "#39744f"],
    ["--primary", "var(--earth)"],
  ])("%s is %s", (token, value) => {
    expect(styles).toContain(`\n  ${token}: ${value};`);
  });

  it("does not turn the main action sage on hover", () => {
    expect(read("src/components/ui/button.tsx")).not.toContain("hover:bg-olive");
  });
});
