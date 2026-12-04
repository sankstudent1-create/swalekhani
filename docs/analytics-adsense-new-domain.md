# Analytics & AdSense for swalekhani.swinfosystems.tech

Checklist for Sanket — what still needs his login / decision. Nothing here
has been submitted or created in any Google account; the code is ready and
waits on these steps.

## 1. Google Analytics 4 — create a property for the new domain

1. In Google Analytics (same Google account as the swinfosystems.tech
   property), create a **new GA4 property** for Swalekhani — do NOT reuse
   the swinfosystems.tech property, so Swalekhani traffic stays separate.
2. In the property, add a **Web data stream** for
   `https://swalekhani.swinfosystems.tech`.
3. Copy the stream's **Measurement ID** (looks like `G-XXXXXXXXXX`).

## 2. Set the env var in Vercel (project: swalekhani)

Set this one variable on the project (Production + Preview), then redeploy:

- `NEXT_PUBLIC_GA_ID` = the new measurement ID from step 1

How the code uses it (`src/components/GoogleAnalytics.tsx`):

- gtag.js loads **only** when `NEXT_PUBLIC_GA_ID` is set and looks like a
  GA4 measurement ID (`G-...`). When it is unset, no analytics script
  loads, no dataLayer is created, and no analytics cookies are set —
  verified in the built output both ways.
- No ID is hardcoded anywhere in the repo.

## 3. AdSense — add the new domain as a site

Status of the wiring (already in the repo, verified on preview):

- `google-adsense-account` meta tag (`ca-pub-...`) is in the root layout.
- `public/ads.txt` contains the matching `google.com, pub-..., DIRECT` line.
- The AdSense script and ad slots only render when `NEXT_PUBLIC_ADS_ENABLED`
  is `true` (see `ADS_SETUP.md` for the slot variables).

Still needs Sanket, in the AdSense dashboard (his login):

1. **Add `swalekhani.swinfosystems.tech` as a site** in AdSense
   (Sites → Add site). The existing publisher ID is unchanged; the
   AdSense account itself still shows the ID as unverified, which only
   Sanket's dashboard can confirm.
2. **Do NOT resubmit or create a new AdSense account** — the site is
   still building traffic, and resubmission stays gated on real traffic
   and Sanket's explicit word (same rule as swinfosystems.tech).
3. Once the new site is approved in AdSense, set the ad env vars in
   Vercel (names only — values come from the AdSense dashboard):
   `NEXT_PUBLIC_ADS_ENABLED`, `NEXT_PUBLIC_ADSENSE_CLIENT`,
   `NEXT_PUBLIC_AD_SLOT_GLOBAL_TOP`, `NEXT_PUBLIC_AD_SLOT_GLOBAL_BOTTOM`,
   `NEXT_PUBLIC_AD_SLOT_TOOLS_TOP`, `NEXT_PUBLIC_AD_SLOT_TOOLS_BOTTOM`.
   Ads stay off until then.

## 4. Privacy / Cookies — already updated

- `/privacy` section 5 now discloses Google Analytics 4 alongside AdSense,
  states plainly that analytics only runs when configured, and links the
  Google Analytics Opt-out Add-on and Ads Settings.
- `/cookies` section 2 lists GA4 cookies (`_ga`, `_ga_<measurement-id>`)
  as conditional on analytics being configured, and section 4 links the
  GA opt-out.
- Groq AI processing, localStorage, newsletter/push, and DPDP disclosures
  are unchanged.
