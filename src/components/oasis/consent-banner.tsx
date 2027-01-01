/**
 * Consent banner + preferences panel.
 *
 * Quiet, restrained and symmetrical: accept and decline carry equal weight,
 * nothing is pre-ticked beyond strictly necessary, and no overlay blocks the
 * page. Marketing and analytics scripts load only after a decision.
 */

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConsent } from "@/lib/marketing/runtime";
import { consentConfig } from "@/config/marketing";
import { onlineOrderingOpen } from "@/lib/ordering";

export function PreferencesPanel({ onClose }: { onClose: () => void }) {
  const { consent, save } = useConsent();
  const [analytics, setAnalytics] = useState(consent.analytics);
  const [marketing, setMarketing] = useState(consent.marketing);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-prefs-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-espresso/40 p-4 sm:items-center"
    >
      <div className="w-full max-w-lg rounded-sm border border-border bg-background p-6 shadow-lg">
        <h2 id="consent-prefs-title" className="font-display text-2xl">
          Privacy preferences
        </h2>
        <p className="mt-3 text-[0.875rem] leading-relaxed text-muted-foreground">
          You choose what we may measure. Your choice is stored on this device and can be changed at
          any time from the footer.
        </p>

        <ul className="mt-6 space-y-5">
          <li className="flex items-start justify-between gap-6">
            <div>
              <p className="text-[0.9375rem]">Strictly necessary</p>
              <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                {onlineOrderingOpen
                  ? "Basket, checkout and security. Always on."
                  : "Security and your saved choices. Always on."}
              </p>
            </div>
            <Switch checked disabled aria-label="Strictly necessary — always on" />
          </li>
          <li className="flex items-start justify-between gap-6">
            <div>
              <p className="text-[0.9375rem]">Analytics</p>
              <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                Anonymous measurement of which pages and products are useful.
              </p>
            </div>
            <Switch checked={analytics} onCheckedChange={setAnalytics} aria-label="Analytics" />
          </li>
          <li className="flex items-start justify-between gap-6">
            <div>
              <p className="text-[0.9375rem]">Marketing</p>
              <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                {onlineOrderingOpen
                  ? "Personalised offers, reminders about a saved basket and relevant advertising."
                  : "Personalised offers and relevant advertising."}
              </p>
            </div>
            <Switch checked={marketing} onCheckedChange={setMarketing} aria-label="Marketing" />
          </li>
        </ul>

        <div className="mt-8 flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              save({ analytics, marketing });
              onClose();
            }}
          >
            Save preferences
          </Button>
        </div>
      </div>
    </div>
  );
}

/** One compact row, with a spacer so it never hides the end of the page. */
export function ConsentBanner({
  onAccept,
  onDecline,
  onPreferences,
}: {
  onAccept: () => void;
  onDecline: () => void;
  onPreferences: () => void;
}) {
  return (
    <>
      <div aria-hidden="true" className="h-20 sm:h-16" />
      <div
        role="region"
        data-consent-banner
        aria-label="Privacy choices"
        className="fixed inset-x-0 bottom-[var(--bottom-nav-h)] z-50 border-t border-border bg-premium/95 backdrop-blur"
      >
        <div className="container-oasis flex items-center justify-between gap-3 py-2">
          <p className="text-[0.8125rem] leading-snug text-muted-foreground">
            Cookies for analytics and offers?{" "}
            <button type="button" onClick={onPreferences} className="min-h-6 underline">
              Preferences
            </button>
          </p>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" onClick={onDecline}>
              Decline
            </Button>
            <Button data-plain onClick={onAccept}>
              Accept
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

export function ConsentManager() {
  const { decided, acceptAll, rejectAll, preferencesOpen, openPreferences, closePreferences } =
    useConsent();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const showBanner = consentConfig.required && !decided;

  return (
    <>
      {showBanner ? (
        <ConsentBanner onAccept={acceptAll} onDecline={rejectAll} onPreferences={openPreferences} />
      ) : null}

      {preferencesOpen ? <PreferencesPanel onClose={closePreferences} /> : null}
    </>
  );
}

/** Footer entry point so a decision can always be revisited. */
export function PrivacyPreferencesLink({ className }: { className?: string }) {
  const { openPreferences } = useConsent();
  return (
    <button
      type="button"
      onClick={openPreferences}
      className={className ?? "link-underline min-h-8 text-driftwood hover:text-foreground"}
    >
      Privacy preferences
    </button>
  );
}
