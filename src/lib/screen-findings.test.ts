import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ConsentBanner, PreferencesPanel } from "@/components/oasis/consent-banner";

vi.mock("@/lib/marketing/runtime", () => ({
  useConsent: () => ({ consent: { analytics: false, marketing: false }, save: () => undefined }),
}));

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx|css)$/.test(name) ? [path] : [];
  });

/** rem or px font sizes below the 12px floor (0.75rem). */
const belowFloor = /(text-\[|font-size:\s*)(0\.([0-6]\d*|7[0-4]\d*)rem|(\d|1[01])(\.\d+)?px)/g;

describe("P3-01: 12px type floor", () => {
  it("declares no font size under 12px", () => {
    const found = files("src").flatMap((path) =>
      (readFileSync(path, "utf8").match(belowFloor) ?? []).map((size) => `${path}: ${size}`),
    );
    expect(found).toEqual([]);
  });
});

describe("P3-02: tabular numerals", () => {
  it("applies them to every number through the base body style", () => {
    const body = /\n {2}body \{[^}]*\}/.exec(readFileSync("src/styles.css", "utf8"));
    expect(body?.[0]).toContain("font-variant-numeric: tabular-nums;");
  });
});

describe("P2-02: compact cookie bar", () => {
  const html = renderToStaticMarkup(
    createElement(ConsentBanner, {
      onAccept: () => undefined,
      onDecline: () => undefined,
      onPreferences: () => undefined,
    }),
  );

  it("keeps the message short and offers Accept, Decline and Preferences", () => {
    // The paragraph's own text, up to the Preferences button.
    const message = /<p[^>]*>([^<]*)/.exec(html)?.[1]?.trim() ?? "";
    expect(message).toContain("analytics and offers");
    expect(message.length).toBeLessThanOrEqual(60);
    for (const label of ["Accept", "Decline", "Preferences"]) {
      expect(html).toContain(`>${label}</button>`);
    }
  });

  it("reserves matching space at the end of the page while it is open", () => {
    expect(html).toMatch(/<div aria-hidden="true" class="h-20[^"]*"><\/div>/);
  });
});

describe("narrow phones: builder pages", () => {
  it.each(["build-a-gift", "build-your-box"])("%s lets its single column shrink", (route) => {
    const source = readFileSync(`src/routes/${route}.tsx`, "utf8");
    expect(source).toMatch(/grid grid-cols-1 [^"]*lg:grid-cols-\[minmax\(0,1fr\)_22rem\]/);
  });
});

describe("privacy preferences while online ordering is off", () => {
  it("does not mention a basket or checkout", () => {
    const html = renderToStaticMarkup(
      createElement(PreferencesPanel, { onClose: () => undefined }),
    );
    expect(html).toContain("Security and your saved choices. Always on.");
    expect(html).not.toMatch(/basket|checkout/i);
  });
});
