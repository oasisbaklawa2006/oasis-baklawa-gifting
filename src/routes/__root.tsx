import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { BottomNav } from "@/components/layout/bottom-nav";
import { SiteHeader } from "@/components/layout/site-header";
import { ShopProvider } from "@/lib/store";
import { CartDrawer } from "@/components/layout/cart-drawer";
import { SiteFooter } from "@/components/layout/site-footer";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { canonicalLinks, siteUrl } from "@/lib/site-url";
import { analyticsConfig } from "@/config/integrations";
import { track } from "@/lib/analytics";
import { MarketingProvider } from "@/lib/marketing/runtime";
import { consentModeDefaultScript } from "@/lib/marketing/scripts";
import { ConsentManager } from "@/components/oasis/consent-banner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-4 text-4xl">This page isn’t here</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The page you’re looking for doesn’t exist or has been moved.
        </p>
        <div className="mt-8">
          <Button asChild>
            <Link to="/">Return home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error instanceof Error ? error : new Error(String(error)), {
      boundary: "tanstack_root_error_component",
    });
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-2xl">This page didn’t load</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Something went wrong on our end. You can try again or head back home.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button variant="outline" asChild>
            <a href="/">Go home</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Oasis Baklawa — Baklawa & Arabic Sweets" },
      {
        name: "description",
        content:
          "Oasis Baklawa: baklawa and Arabic sweets made in small batches, boxed for gifting, with corporate and wholesale supply.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#FBF9F6" },
      ...(analyticsConfig.searchConsoleVerification
        ? [{ name: "google-site-verification", content: analyticsConfig.searchConsoleVerification }]
        : []),
    ],
    links: [
      // Self-referencing canonical for every route, only when an approved origin is configured at build time
      // (see canonicalLinks). Leaf routes deliberately do not emit canonical links, avoiding duplicates.
      ...canonicalLinks(matches[matches.length - 1]?.pathname ?? "/"),
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400;500;600&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "#organization",
              name: "Oasis Baklawa",
              url: siteUrl("/"),
              description:
                "Middle Eastern confectionery house producing baklawa and Arabic sweets in small batches, with gifting, corporate and wholesale supply.",
              // TODO(oasis): add logo, sameAs profile URLs and contactPoint once live.
            },
            {
              "@type": "WebSite",
              "@id": "#website",
              name: "Oasis Baklawa",
              url: siteUrl("/"),
              publisher: { "@id": "#organization" },
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: `${siteUrl("/search")}?q={search_term_string}`,
                },
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }),
      },
      // Consent Mode v2 defaults are set before any tag can load; the tags
      // themselves are injected client-side only after a consent decision.
      { children: consentModeDefaultScript },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const headerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    track({ name: "page_view", params: { page_path: pathname } });
  }, [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      <MarketingProvider>
        <ShopProvider>
          <div className="flex min-h-dvh flex-col bg-background pb-[var(--bottom-nav-h)]">
            <a
              href="#content"
              onClick={() => {
                const main = mainRef.current;
                if (!main) return;
                if (headerRef.current) {
                  main.style.scrollMarginTop = `${headerRef.current.offsetHeight}px`;
                }
                // Make <main> programmatically focusable only for this skip. A permanent
                // tabindex="-1" can make iOS Safari restore the top of <main> after Back
                // (WebKit 272624), so the attribute is removed again as soon as focus leaves.
                main.setAttribute("tabindex", "-1");
                main.addEventListener("blur", () => main.removeAttribute("tabindex"), {
                  once: true,
                });
              }}
              className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
            >
              Skip to main content
            </a>
            <SiteHeader headerRef={headerRef} />
            <main ref={mainRef} id="content" className="flex-1 scroll-mt-48">
              {/* Required: nested routes render here. */}
              <Outlet />
            </main>
            <SiteFooter />
            <BottomNav />
          </div>
          <CartDrawer />
          <ConsentManager />
          <Toaster position="bottom-right" mobileOffset={{ bottom: 88 }} />
        </ShopProvider>
      </MarketingProvider>
    </QueryClientProvider>
  );
}
