# WA-15 – WA-17 Gifting retail contracts (sandbox-only, held)

Base: Gifting `main` `12dc8c29`. Core sources reviewed: CONNECT-2 (`20260927220000_connect2_consumer_channel_authority.sql`),
retail commerce (`20261119200000_retail_orders_identity_payments_v1.sql`, `supabase/functions/retail-checkout`). **Nothing is activated:**
the payment launch hold stays on, live Razorpay capture/activation is disabled, no provider credentials are added.

## WA-15 — CONNECT-2 retail offer binding (`src/commerce/retail-offer-binding.ts`)
Binds the sanitized CONNECT-2 catalogue projection to Core's `price-display` answer. Catalogue identity comes only from CONNECT-2;
price only from Core; "website approved" only from an explicit approved-product list (default empty — a Core row is not automatic
publication). Availability and checkout certification are never asserted, so `canEnableRetailOrdering` is false for every offer.
Core prices for products absent from the catalogue are ignored and reported.

## WA-16 — Gift configuration & checkout/order submission (`src/commerce/retail-checkout-flow.ts`)
Guarded sequence session → quote → order → sandbox payment intent with cross-response reconciliation (quote lines = requested lines,
quote not expired, order `pending_payment`, order total = quote total, intent paise = order total). The payment launch hold is checked
first and blocks everything while `paymentLaunchPolicy.operational` is false. The result type fixes `liveCaptureEnabled: false`; the
existing client already rejects non-`rzp_test_` key ids. A test asserts the flow is not imported by any route/server function.
Gift *configuration* (build-a-gift) has no Core contract: no retail gift-configuration RPC exists, so no configuration persistence was invented.

## WA-17 — Account, enquiries & fulfilment: contract gaps (no code added)
- **Account:** Core has `retail_customer_link_account_v1(text)` (authenticated) and guest sessions via MSG91; Gifting has no verified wiring and none was invented.
- **Enquiries:** Option A scoped enquiry persistence is already merged (`GIFTING_OPTION_A_SCOPED_ENQUIRY_PERSISTENCE.md`).
- **Fulfilment / order status:** Core exposes only table SELECT on `retail_orders`/`retail_quotes`/`retail_customers` to `authenticated` and no consumer fulfilment/shipment-status RPC.
  Missing: a governed consumer order-status/fulfilment read contract.

## Missing backend / webhook contracts (activation blockers)
1. Deployed and certified Core `retail-checkout` edge function (source is a CANDIDATE; deployment is a governed Core release step).
2. Razorpay webhook → Core `retail_payment_event_apply_v1` chain certified end-to-end in sandbox (Core `razorpay-webhook` function exists; Gifting `/api` webhook path is not the retail authority).
3. Approved retail settings and architecture approval (`retail_commerce_readiness_v1` currently pending owner approval).
4. Stock/availability authority (`stockReservationEnforced: false` today).
5. Consumer order-status/fulfilment read; gift-configuration contract.
6. Owner-approved product list for website publication; CONNECT-2 token/consumer issuance in an isolated environment.

`PR MERGED != STAGE CLEARED`.
