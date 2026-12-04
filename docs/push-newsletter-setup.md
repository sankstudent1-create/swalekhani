# Push notifications + newsletter — setup guide

Workstream 4 of the Swalekhani growth pass (4 December 2026). This is the
operator guide for Sanket: what was built, what he has to do before it goes
live, and what is deliberately NOT production-ready yet.

## What was built

| Piece | File |
|---|---|
| Shared store (newsletter + push) | `src/lib/subscriptions.ts` (Supabase-backed since 2026-12-04 migration; server-only client in `src/lib/supabase-server.ts`, SQL in `supabase/migrations/001_subscriptions.sql`) |
| Newsletter subscribe | `src/app/api/newsletter/route.ts` (POST) |
| Newsletter unsubscribe | `src/app/api/newsletter/unsubscribe/route.ts` (POST) |
| Push subscribe / delete | `src/app/api/push/route.ts` (GET / POST / DELETE) |
| Push test-send (VAPID ping) | `src/app/api/push/test/route.ts` (POST) |
| One-click unsubscribe page | `src/app/unsubscribe/page.tsx` + `UnsubscribeClient.tsx` |
| Signup component | `src/components/NewsletterSignup.tsx` |
| Notification settings component | `src/components/PushSettings.tsx` |
| Service-worker push handlers | appended section in `public/sw.js` (marked WORKSTREAM 4; nothing above it was touched) |
| Disclosures | `src/app/privacy/page.tsx`, `src/app/cookies/page.tsx` |

**Not mounted yet.** `NewsletterSignup` and `PushSettings` are built but not
rendered anywhere — `layout.tsx` was outside this workstream's file list.
Suggested homes: `NewsletterSignup` in the site footer, `PushSettings` in a
Settings section or the footer. Nothing asks for notification permission
until a user taps "Enable notifications" inside `PushSettings`.

Verified before delivery: no email sender, no push backend and
no VAPID keys existed in the repo. The VAPID JWT signing in
`src/app/api/push/test/route.ts` was round-trip verified locally (a freshly
generated keypair signs a JWT that checks out against its public key).
**Live delivery has not been proven yet** — that needs real keys + a real
browser subscription (steps below).
**2026-12-04 update:** the store is now Supabase (see §"What is NOT
production-ready", item 1) — no database gap remains, but the migration SQL
still has to be run once in the dashboard and the flows re-proven on preview.

## API reference

### Newsletter

`POST /api/newsletter` — subscribe.
Request: `{ "email": "you@example.com", "consent": true, "source": "footer" }`
(`consent` must be `true` — the API refuses a signup without the explicit
checkbox.) Response: `{ ok, message, email, unsubscribeUrl }`.
Rate limit: 5 signups / 10 min per IP.

`POST /api/newsletter/unsubscribe` — unsubscribe, no login.
Request: `{ "email": "you@example.com", "token": "<48-hex-char token>" }`
Response: `{ ok, message }`. A bad token or unknown email returns 404
without saying which, so the endpoint cannot be used to probe subscribers.
Rate limit: 10 / 10 min per IP.

`GET /unsubscribe?email=...&token=...` — the page calls the API on load and
shows the confirmation. The link itself is the one click.

### Push

`POST /api/push` — save a browser subscription.
Request: `{ "subscription": { "endpoint": "https://…", "keys": { "p256dh": "…", "auth": "…" } } }`
Response: `{ ok, id, message }`. The `id` (e.g. `push_a1b2c3d4`) is the
visible subscription ID shown in PushSettings.

`GET /api/push?endpoint=...` — look up the stored ID for an endpoint the
caller's own browser already holds (so settings can show the ID after the
browser's storage was cleared). Response: `{ ok, subscribed, id? }`.

`DELETE /api/push` — delete a subscription entirely.
Request: `{ "id": "push_…" }` or `{ "endpoint": "https://…" }`.
Response: `{ ok, message }`. After this, we can no longer push to that browser.

`POST /api/push/test` — send ONE test push to a stored subscription.
Request: `{ "id": "push_…" }`. Response: `{ ok, message }` or an error
(404 unknown ID, 410 subscription expired — the record is deleted
automatically, 503 VAPID not configured). Rate limit: 3 / hour per IP.
**Test-only route** — see "Before real users" below.

## Env vars (names only — never commit values)

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel, all envs | Shared swremote Supabase project URL (same as sister projects). |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel, **preview + production** | Server-only key. Bypasses RLS; lives only in server routes, never in the browser, never in git. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Vercel, all envs | Public VAPID key. Sent to browsers; used to subscribe. |
| `VAPID_PRIVATE_KEY` | Vercel, **Production only** | Private VAPID key. Signs test pushes. Never in the browser, never in git. |
| `VAPID_SUBJECT` | Vercel, all envs | Contact for the push service, e.g. `mailto:advsanket01@gmail.com`. |

### Generating VAPID keys (run on your own machine, once)

```bash
node -e "const c=require('node:crypto');const b=(x)=>Buffer.from(x).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const {publicKey,privateKey}=c.generateKeyPairSync('ec',{namedCurve:'prime256v1'});const pj=publicKey.export({format:'jwk'}),qj=privateKey.export({format:'jwk'});const pt=Buffer.concat([Buffer.from([0x04]),Buffer.from(pj.x,'base64url'),Buffer.from(pj.y,'base64url')]);console.log('NEXT_PUBLIC_VAPID_PUBLIC_KEY='+b(pt));console.log('VAPID_PRIVATE_KEY='+qj.d);console.log('VAPID_SUBJECT=mailto:advsanket01@gmail.com');"
```

Copy the three lines into Vercel (Project → Settings → Environment
Variables), then redeploy. `VAPID_PRIVATE_KEY` is the one that must stay
secret — it is the only thing that proves a push really came from
Swalekhani. If it ever leaks, generate a new pair and replace all three
values. Do **not** paste the keys in chat, in a doc, or in the repo.

## How to try it, step by step

### Newsletter
1. Mount `NewsletterSignup` (footer) and deploy.
2. Open the site, enter an email, tick the consent checkbox, submit.
3. The confirmation shows on screen and includes your personal unsubscribe
   link. No confirmation email arrives — there is no email sender yet.
4. Open the unsubscribe link (`/unsubscribe?email=…&token=…`). The page
   unsubscribes you on load and says so. Open it again: it reports you
   were already unsubscribed.

### Push
1. Set the three VAPID env vars in Vercel and redeploy.
2. Mount `PushSettings` and deploy. Open it on a phone or desktop browser.
3. Read the explainer, tap **Enable notifications**, allow the browser
   prompt. Your subscription ID appears (e.g. `push_a1b2c3d4`).
4. Tap **Send me a test notification**. A "Test notification from
   Swalekhani" should appear. Tap it — it opens (or focuses) Swalekhani.
5. Tap **Turn off notifications**: the browser unsubscribes and the server
   record is deleted. Tap **Delete my subscription entirely** any time to
   remove the server record by ID, even if the browser's own subscription
   is already gone.

## Newsletter footer template (required in every newsletter email)

Every newsletter email **must** end with this footer, with the reader's own
link filled in. The unsubscribe URL is built per subscriber as
`/unsubscribe?email=<their email>&token=<their token>`:

```
---
Swalekhani — Letters that get answers.
You are getting this because you asked for one short email a month from Swalekhani.
Unsubscribe in one click: https://swalekhani.vercel.app/unsubscribe?email=<email>&token=<token>
Questions? Write to advsanket01@gmail.com — Swinfosystems LLP.
```

## What is NOT production-ready (Sanket's steps)

1. **The store moved to Supabase on 2026-12-04** (was a local JSON file).
   Tables `swalekhani_newsletter` + `swalekhani_push_subscriptions` in the
   shared swremote project, RLS deny-by-default, server-only via
   `SUPABASE_SERVICE_ROLE_KEY`. SQL:
   `supabase/migrations/001_subscriptions.sql` — run it once in the
   Supabase dashboard SQL Editor (idempotent, safe to re-run). Env vars
   `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set in
   Vercel (preview + production). API shapes, rate limits, tokens and
   push IDs are unchanged from the JSON version.
2. **There is no email sender.** Signup records consent and nothing is sent.
   The component says this honestly on screen. Before the first real
   newsletter, add a sender (e.g. Resend / your mail provider) and a
   send endpoint that reads the store, sends to `subscribed` addresses
   only, and uses the footer template above. Do **not** claim emails are
   being delivered until that exists.
3. **No real content pushes yet.** `/api/push/test` sends a no-payload
   "ping"; the service worker shows a fixed test message. Sending a real
   titled message needs AES-GCM payload encryption (RFC 8291) — use the
   standard `web-push` npm package (`npm install web-push`) for that, do
   not hand-roll it. The service worker already handles a JSON body
   `{ title, body, url }` when one arrives.
4. **`/api/push/test` is unprotected.** Anyone who knows a subscription ID
   can trigger one test ping to that browser (rate-limited to 3/hour per
   IP). Before real users enable notifications, delete this route or put
   it behind an admin check.
5. **No JSON store file any more.** The Supabase migration removed the
   `data/subscriptions.json` store, so no subscriber data is ever written
   to disk or git. (The old `SUBSCRIPTIONS_STORE_PATH` env var is gone.)
6. **Components are English-only for now.** The site is 25 languages, but
   the dictionaries were outside this workstream's file list. The two new
   components and the unsubscribe page are English until a translation
   pass covers them.

## Data stored (the whole list)

- Newsletter: email (lower-cased), consent timestamp, unsubscribe token,
  status, optional signup source. Nothing else.
- Push: subscription ID, push endpoint, the browser's `p256dh` / `auth`
  keys, created timestamp, browser user-agent string. No name, no email,
  no IP, no tracking.
- Browser localStorage: `swalekhani-push-id` (the visible subscription ID,
  so settings can show it). Drafts, language and theme are unchanged.
- Unsubscribing keeps the email on a do-not-email list (status
  `unsubscribed`) so an old signup cannot re-add the person; deleting a
  push subscription removes the record entirely.
