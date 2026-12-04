# Push notifications + newsletter — setup guide

Workstream 4 of the Swalekhani growth pass (4 December 2026). This is the
operator guide for Sanket: what was built, what he has to do before it goes
live, and what is deliberately NOT production-ready yet.

## What was built

| Piece | File |
|---|---|
| Shared store (newsletter + push) | `src/lib/subscriptions.ts` (Supabase-backed since 2026-12-04 migration; server-only client in `src/lib/supabase-server.ts`, SQL in `supabase/migrations/001_subscriptions.sql`) |
| Newsletter subscribe | `src/app/api/newsletter/route.ts` (POST) |
| Newsletter send (admin-only) | `src/app/api/newsletter/send/route.ts` (POST) — SMTP via nodemailer; see §"Newsletter send endpoint" |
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
The newsletter send endpoint is also built (see §"Newsletter send endpoint")
but sends nothing until SMTP values are set in Vercel; the admin gate was
verified locally (no/wrong secret → 401, right secret → past the gate).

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

`POST /api/newsletter/send` — send a newsletter to subscribed readers.
**Admin-only.** Caller must send the admin secret as
`Authorization: Bearer <secret>` (see `src/lib/admin-auth.ts`:
`NEWSLETTER_ADMIN_SECRET`, falling back to the shared
`PUSH_TEST_ADMIN_SECRET` — same pattern as `/api/push/test`). No secret /
wrong secret → 401; no secret configured at all → 503. Never open.
Request: `{ "subject": "…", "body": "…", "dryRun": false, "only": "a@b.com" }`
(`subject` 1–200 chars, `body` 1–20,000 chars plain text. `dryRun: true`
reads the store and reports who would get the mail but sends nothing.
`only` sends to that one subscribed address only — the test-send path;
404 when it is not subscribed.) The required footer (below) is appended
per reader with that reader's own unsubscribe link.
Reads ONLY rows with status `subscribed`. Max 500 recipients per call.
Rate limit: 2 sends / hour per IP. Returns `{ ok, sent, failed, total,
failedEmails }` — counts only, never full bodies.
503 when SMTP is not configured yet (names the missing vars).

### Newsletter send endpoint (2026-12-04)

**Sender chosen: SMTP** — the same SMTP account family the sister
projects already use (srotfinance, fin and swinfosystems all carry
`SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` env vars on Vercel; no Resend or
other sender exists anywhere on the team). No new account was created.
Transport is nodemailer, no hand-rolled SMTP. The sender is chosen
purely by env vars — Gmail SMTP or Zoho SMTP both work with the same
code (see `src/lib/newsletter-sender.ts`).

**Zoho is the Swalekhani sender (2026-12-04).** The mailbox is
hq@swinfosystems.tech (Mail Free, active; contact@swinfosystems.tech
is an alias on it; MX/SPF/DKIM live). When the SMTP host is a Zoho
host and `SMTP_FROM` is unset, the From header defaults to
`Swalekhani <hq@swinfosystems.tech>`. See §"Zoho Mail sender — the
credential Sanket must create" for the exact values and steps.

**Why not Gmail:** the Gmail connector is connected (account
sanketwanveinfosystems@gmail.com, send scope granted) but it only runs
from this machine's CLI — a Vercel server route cannot call it. Gmail
SMTP still works through this endpoint if the Gmail SMTP vars are set
instead, but Zoho is the chosen sender. **A Zoho web login is NOT an
SMTP credential** — the password Sanket types into mail.zoho.com must
never be put in `SMTP_PASS`. What SMTP needs is a Zoho
application-specific password (see below).

**Test-send procedure** (only after the Supabase DDL has run — see item 1
below — and SMTP vars are set): subscribe advsanket01@gmail.com via
`POST /api/newsletter`, then call the send endpoint with `only:
"advsanket01@gmail.com"` and a short test subject/body. One recipient,
one email. Check the inbox, then the unsubscribe link in it.

### Zoho Mail sender — the credential Sanket must create

**Status 2026-12-04: BLOCKED on one credential — and on a sender
swap.** The code is rewired for Zoho and proven on preview up to the
point where a password is needed (dry-run works; the Zoho
host/user/password resolution is unit-tested locally 15/15). **No real
Zoho email has been sent yet** — no Zoho SMTP password exists in our
access, and no agent can create one. Only Sanket can, from his own
Zoho login. Separately, the swalekhani Vercel project ALREADY carries
`SMTP_*` vars on Preview + Production (set 2026-12-04 17:23 UTC,
values unknown to any agent — most likely the Gmail values from the
sister project, per the old instruction to copy them). Those vars were
NOT overwritten: switching the sender to Zoho means replacing
`SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` in Vercel with the Zoho values
below — Sanket's step, after creating the app password. Until then a
real send attempt would use the existing (unknown) sender, so no real
send was attempted on preview. Do not claim Zoho sending works until
a real send returns `sent > 0` with the Zoho vars in place.

**What is needed — exactly one credential:** a Zoho
**application-specific password** for the mailbox
**hq@swinfosystems.tech**. It is a 12-character passcode Zoho
generates for one application; it is shown once and can be revoked
without changing the web login password. It is NOT the password Sanket
types into mail.zoho.com, and that web password must never go into
`SMTP_PASS`.

**How to generate it (from Zoho's own docs):**
1. Sign in to Zoho Accounts — accounts.zoho.in for an India-DC
   account (accounts.zoho.com otherwise) — as hq@swinfosystems.tech.
2. In the left menu click **Security**, then **App passwords**.
3. Click **Generate New Password**. Enter a name for the application,
   e.g. `Swalekhani newsletter`. Click **Generate**.
4. Copy the 12-character password immediately — Zoho shows it only
   once. (Enter it in clients without spaces.)
5. If the account does not have multi-factor authentication on yet,
   Zoho still recommends an app-specific password for email clients;
   with MFA on, the web password will simply not work for SMTP at all.

Sources (Zoho's own docs, fetched 2026-12-04):
- SMTP settings — https://www.zoho.com/mail/help/zoho-smtp.html
  (free-org users: smtp.zoho.com, port 465 SSL or 587 TLS; paid orgs
  with a domain address: smtppro.zoho.com. The precise host for an
  account, per data centre, is shown in Zoho Mail → Settings → Mail
  Accounts → Server Configuration Details.)
- App-specific passwords —
  https://www.zoho.com/mail/help/adminconsole/two-factor-authentication.html
  and https://help.zoho.com/portal/en/kb/accounts/manage-your-zoho-account/articles/securing-your-zoho-account

**Vercel env vars to set (names only — never paste values in chat or
git).** Set on **Preview + Production**, then redeploy. `SMTP_FROM`
is optional: leave it unset and the From header becomes
`Swalekhani <hq@swinfosystems.tech>` automatically.

| Name | Value to set |
|---|---|
| `SMTP_HOST` | `smtp.zoho.in` (India data centre. If auth fails, check the exact host in Zoho Mail → Settings → Mail Accounts → Server Configuration Details — it may show `smtp.zoho.com` instead.) |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` (STARTTLS on 587; use `465` + `true` for implicit SSL instead) |
| `SMTP_USER` | `hq@swinfosystems.tech` |
| `SMTP_PASS` | the application-specific password from the steps above |
| `SMTP_FROM` | optional — leave unset for the `Swalekhani <hq@swinfosystems.tech>` default |
| `NEWSLETTER_ADMIN_SECRET` | optional — own admin secret for the send route; when unset it falls back to `PUSH_TEST_ADMIN_SECRET` |

**After setting the vars:** subscribe advsanket01@gmail.com via
`POST /api/newsletter`, then call the send endpoint with `only:
"advsanket01@gmail.com"` and a short test subject/body. One recipient,
one email. Check the inbox, then the unsubscribe link in it. A
`502` naming authentication means the app password (or host) is
wrong; a `503` naming `SMTP_PASS` means the var is still missing.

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
| `VAPID_PRIVATE_KEY` | Vercel, **Preview + Production** | Private VAPID key. Signs test pushes. Never in the browser, never in git. |
| `VAPID_SUBJECT` | Vercel, all envs | Contact for the push service, e.g. `mailto:advsanket01@gmail.com`. |
| `PUSH_TEST_ADMIN_SECRET` | Vercel, **Preview + Production** | Shared admin secret gating `/api/push/test` and (as fallback) `/api/newsletter/send` (`Authorization: Bearer <secret>`). Server-only, never in git. |
| `NEWSLETTER_ADMIN_SECRET` | Vercel, preview + production (optional) | Own admin secret for the newsletter send route. When unset, the route falls back to `PUSH_TEST_ADMIN_SECRET`. |
| `SMTP_HOST` | Vercel, preview + production | SMTP server for the newsletter sender. **Zoho: `smtp.zoho.in`** (India DC; confirm in Zoho Mail → Settings → Mail Accounts → Server Configuration Details). |
| `SMTP_PORT` | Vercel, preview + production | SMTP port, default 587 when unset. Zoho: `587` (STARTTLS) or `465` (SSL). |
| `SMTP_SECURE` | Vercel, preview + production | `true` for implicit TLS (port 465), `false` otherwise. Zoho on 587: `false`. |
| `SMTP_USER` | Vercel, preview + production | SMTP login (username). **Zoho: `hq@swinfosystems.tech`** (full mailbox address). |
| `SMTP_PASS` | Vercel, preview + production | SMTP password / app password. **Zoho: the application-specific password for hq@swinfosystems.tech — never the web login password.** Never in git, never in chat. |
| `SMTP_FROM` | Vercel, preview + production (optional) | From address readers see. Leave unset on a Zoho host and it defaults to `Swalekhani <hq@swinfosystems.tech>`. |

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
Unsubscribe in one click: https://swalekhani.swinfosystems.tech/unsubscribe?email=<email>&token=<token>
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
2. **Email sender: endpoint built and rewired for Zoho, one credential
   missing.** `POST /api/newsletter/send` (2026-12-04) is admin-gated,
   reads only `subscribed` rows, appends the footer template per reader
   with their own unsubscribe link, rate-limits, verifies the SMTP
   connection before sending (a bad host/password fails fast with one
   clear 502), and logs counts only. It sends via SMTP (nodemailer)
   and works with Gmail SMTP or Zoho SMTP depending on env. Zoho is
   the chosen sender: `SMTP_HOST=smtp.zoho.in`, `SMTP_USER=
   hq@swinfosystems.tech`, From defaults to `Swalekhani
   <hq@swinfosystems.tech>`. **But the switch has not happened yet:**
   Preview + Production already carry `SMTP_*` vars (set 2026-12-04
   17:23 UTC, values unknown — most likely Gmail, per the old
   instruction to copy the sister project's values), and they were
   deliberately NOT overwritten. Sanket's steps are: (1) create the
   Zoho app-specific password (see §"Zoho Mail sender"), (2) replace
   `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` in Vercel (Preview +
   Production) with the Zoho values and redeploy. Until then the route
   would send through the existing (unknown) sender — so no real send
   was attempted on preview. Do **not** claim emails are being
   delivered until a real send returns `sent > 0` with Zoho vars in
   place.
3. **No real content pushes yet.** `/api/push/test` sends a no-payload
   "ping"; the service worker shows a fixed test message. Sending a real
   titled message needs AES-GCM payload encryption (RFC 8291) — use the
   standard `web-push` npm package (`npm install web-push`) for that, do
   not hand-roll it. The service worker already handles a JSON body
   `{ title, body, url }` when one arrives.
4. **`/api/push/test` is gated (2026-12-04).** It requires
   `Authorization: Bearer <PUSH_TEST_ADMIN_SECRET>` (Vercel env,
   Preview + Production) and returns 401 without it; it fails closed
   with 503 if the secret itself is not configured. Rate-limited to
   3/hour per IP. Before real users enable notifications, consider
   deleting this route anyway — the gate is for testing, not a login.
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
