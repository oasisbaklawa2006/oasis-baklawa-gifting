import {
  canEnableRetailOrdering,
  fixtureRetailEvidence,
} from "@/lib/catalogue/retail-offer-policy";
import { paymentLaunchPolicy } from "@/payments/launch-policy";

/** False until the catalogue and payment handoff are certified. Bag and checkout stay hidden. */
export const onlineOrderingOpen = canEnableRetailOrdering({
  ...fixtureRetailEvidence,
  checkoutCertified: paymentLaunchPolicy.operational,
});

/** Core has no receiver for newsletter or rewards sign-ups yet, so neither form is shown. */
export const signupsOpen = false;
