# Swalekhani International — workflow (branch `international`)

Base: `main` @ `852a2bc` (production, 2026-12-27). Branch pushed for
preview as `c978763` on Sanket's word (2026-12-27); viewer-test fixes
(2026-12-27) are local on top, uncommitted, until Sanket checks files.

## The workflow change in one line

India stays exactly as today (INR + Razorpay). A foreign account is
decided **once, at signup**, by billing country — then it sees USD
pricing and pays through Dodo Payments as Merchant of Record. The two
workflows never mix on one account.

## How a foreign customer flows

1. Lands on `/international`, `/international/uae`,
   `/international/kenya` or `/international/philippines`
   (local audience, sample letters, USD pricing).
2. Clicks Start free pilot / Choose plan →
   `/dashboard/signup?country=AE&plan=business`. Signup preselects the
   billing country; the user can still change it before creating the
   account. Country + intended plan ride in auth metadata.
3. First dashboard login creates the profile with `billing_country`
   (tolerant retry if phase-17 SQL has not run yet). After signup the
   country is locked by the DB guard — change is admin-only, so nobody
   can arbitrage India vs USD pricing by flipping country. Repair path:
   if the profile was created before phase-17 SQL (stuck on `IN`) but
   auth metadata says a foreign country, `POST
   /api/dashboard/billing-country-repair` fixes it server-side once —
   only for a Free account with no Razorpay subscription/payment and
   no international subscription. It never changes a paid account and
   never moves a foreign account back to India.
4. Plan page: non-India accounts see the International panel instead
   of Razorpay — USD plans, monthly/annual toggle, add-on steppers,
   subscription list, billing-portal button. India accounts see zero
   change.
5. Checkout: server prices from `src/lib/international.ts`
   (client-sent amounts ignored), creates a Dodo Checkout Session for
   the env-configured product with the intent in metadata, redirects.
6. Dodo is the legal seller to the foreign customer: it collects the
   payment and customer-side VAT/GST/sales tax, and pays out to the
   Indian bank account. No direct Razorpay International, so no
   buyer-country tax problem lands on Swinfosystems.
7. Webhook `/api/payments/dodo/webhook` verifies the signature on the
   raw body, records the event id first (redelivery = acknowledged,
   never applied twice), checks the product id matches the intent,
   mirrors the subscription in `cd_intl_subscriptions`, and activates
   plan/add-ons. Browser return is never proof of payment.
8. Cancel/manage: Dodo customer portal from the plan page. Access
   stays till period end; after that the account returns to Free.
   Data is never deleted. Add-ons are separate subscriptions, same
   no-double-charge rule as Razorpay add-ons.

## Pricing (USD, annual = 10× monthly)

| Region | Pro | Business | Multi-Branch | Extra branch | Extra user |
|---|---|---|---|---|---|
| Gulf (UAE) / Developed (Other) | $19 / $190 | $49 / $490 | $99 / $990 | $9/mo | $3/mo |
| Emerging (Kenya, Philippines) | $9 / $90 | $24 / $240 | $49 / $490 | $5/mo | $2/mo |

Same plan limits as India (branches/users/letters/emails). Price is
tied to billing country, never IP address.

## Switch-on checklist (in order, each step needs Sanket's word)

1. **Dodo account**: apply as individual/unregistered seller with PAN.
   Confirm in writing before building products: SaaS acceptance,
   payout to Indian bank, FIRA/remittance proof, exact stacked fees
   (base + non-US + subscription), payout fees, refund/chargeback
   terms.
2. **Run SQL**: `supabase/phase17-international-dodo.sql` in Supabase
   SQL editor (shared swremote project). Idempotent.
3. **Create Dodo products** (test mode first): one subscription
   product per region × item × interval, priced exactly as the table
   above. Env keys:
   `DODO_PRODUCT_<GULF|EMERGING|DEVELOPED>_<PRO|BUSINESS|MULTI_BRANCH|ADDON_BRANCH|ADDON_USER>_<MONTHLY|ANNUAL>=pdt_...`
   (30 products; Developed can reuse Gulf prices at launch.)
4. **Vercel env** (server-only, Preview = test mode first):
   `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`,
   `DODO_PAYMENTS_ENVIRONMENT=test_mode`, plus product ids.
   Secrets go through secure entry / Vercel directly — never chat.
5. **Dodo webhook**: endpoint
   `https://swalekhani.swinfosystems.tech/api/payments/dodo/webhook`,
   events `subscription.*` + `payment.succeeded/failed`.
6. **Test end-to-end in test mode**: foreign signup (AE) → checkout →
   webhook activates plan → add-on branch → portal cancel → access
   till period end. Also confirm an India account still sees only
   Razorpay/INR.
7. **Live mode**: repeat products/webhook/env with
   `DODO_PAYMENTS_ENVIRONMENT=live_mode` in Production only, one small
   real purchase + refund test, then open the pilot.

Until steps 1–4 are done, international checkout answers 503 with a
pilot email message and the free account works normally.

## Money guardrails (no CA/GST operating model)

- Track all sales under the same PAN monthly. Alert at ₹15 lakh in a
  financial year; pause new foreign sales before ₹20 lakh (services
  GST registration threshold, Maharashtra). Crossing it makes GST
  registration mandatory — this plan does not avoid that.
- Keep for every payout: Dodo payout report, bank inward-remittance
  advice/FIRA, invoice/receipt, plan + country record.
- Income tax still applies to earnings.

## 30-day country test (after switch-on)

UAE SMEs (fastest money), Kenya SACCOs (closest fit), Philippines
cooperatives (volume). 100 verified prospects per country, free pilot +
paid annual pilot offer (no live demos — no executives to run them; self-serve only). Go = ≥10 replies, ≥5 free pilots started, ≥2 paid pilots
(or 1 Multi-Branch) per country. Follow paid pilots, not opinions.

## Known gaps before selling

- Arabic right-to-left letter output must be checked before promising
  Arabic templates in UAE (page says this honestly).
- Kenya/Philippines local payment expectations (M-Pesa, GCash) to be
  checked during pilots; Dodo checkout methods decide.
- Letterhead fields are still India-flavoured in places (GSTIN/CIN
  labels); generic Tax ID / Registration No. labels are the next
  product pass after pilot replies.
- Existing foreign users created before this branch (no
  `billing_country` in auth metadata) default to `'IN'`; the repair
  route cannot help them — admin sets their country once in Supabase
  (service role bypasses the guard) after verifying they are foreign
  and unpaid.
- Public pages do not name the Merchant of Record until the provider
  approves the account; wording stays generic + tax-at-checkout line.
- M-Pesa/GCash/AED/Arabic are not promised anywhere; country pages say
  card at launch and ask about annual-pilot payment options.
