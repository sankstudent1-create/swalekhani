# Engagement caps — Swalekhani prompts (install / draft / newsletter)

One queue, one rulebook. There is a single prompt queue owned by
`src/components/EngagementPrompts.tsx`. No prompt type renders on its
own authority: install and draft render inside that component, and the
newsletter prompt (workstream 4) must ask the queue for the slot and
render only when granted. This file is the contract — if a cap changes
here, the code in `EngagementPrompts.tsx` must change with it.

## The caps (all enforced in code, not by convention)

| Rule | Value | Where |
|---|---|---|
| Max prompts per session | **1, any type** | `sessionStorage: swalekhani-engagement-shown-this-session` |
| Max prompts across types | **1 per 7 days** | `localStorage: swalekhani-engagement-last-shown` (ms timestamp, set on every show) |
| First visit | **Never** — minimum 2 visits | `localStorage: swalekhani-engagement-visits` (bumped once per session) |
| Delay after page load | Install 30s · Draft 15s · Newsletter 30s | `SHOW_DELAY_MS` in `EngagementPrompts.tsx` |
| Dismissal remembered | Install 30 days · Draft 7 days · Newsletter 30 days | `localStorage: swalekhani-engagement-dismissed-<type>` |
| Install, after real install | Never again | `localStorage: swalekhani-engagement-installed` = `"1"` (set on `appinstalled` / accepted `userChoice`) |
| Already installed / standalone | Never | `matchMedia("(display-mode: standalone)")` or `navigator.standalone` |

Priority when several prompts are eligible in the same session:
draft (15s) is checked first — it is the most useful — then install
(30s). Whichever shows first consumes the session slot and starts the
7-day global clock, so the others wait for a later eligible window.
Newsletter requests arriving while a prompt is already showing, or
after the session slot is used, are refused silently (no queueing, no
retry — the newsletter component simply tries again on a later visit).

## Per-prompt rules

### Install prompt
- Shows only when installation is actually possible: a captured
  `beforeinstallprompt` event (Android/desktop Chrome & co.), OR iOS
  Safari. The browser's own mini-infobar is suppressed
  (`preventDefault()` on the event) so only the calm card appears.
- iOS: there is no programmatic install and no fake "Install" button.
  The card shows the real steps only — Share in Safari → Add to Home
  Screen — with a single "Got it" button. iPadOS 13+ (reports as
  Macintosh) is detected via `maxTouchPoints`; in-app browsers
  (CriOS/FxiOS/EdgiOS) are excluded, since they have no Add to Home
  Screen in the same place.
- Never shown when already installed, in standalone display mode, or
  after the user dismissed it within 30 days.
- Dismissing ("Not now" / ×) records the dismissal; accepting records
  the install.

### Continue-your-draft prompt
- Shows only when a **real** saved draft exists in localStorage key
  `swalekhani-studio-draft-v1` (owned by `src/hooks/useLetterState.ts`):
  the stored JSON parses, has a `form` object, and at least one of
  `body, sub, toD, toA, sn, h1, e1, ph, em` is non-empty. Defaults do
  NOT count: salutation "Sir", closing "Yours faithfully", and the
  auto-seeded date (`dt`) are ignored. A corrupted value is treated
  as "no draft", never as an error.
- Never shown on the studio page itself (`/tools/letterpad-generator`):
  the studio auto-restores the draft there, so a prompt would be noise.
- "Continue draft" links to `/tools/letterpad-generator`; "Not now" /
  × dismisses for 7 days (the global 7-day cap applies on top).

### Newsletter prompt (coordinator update, 4 Dec 2026 — renders in EngagementPrompts)
Workstream 4 built the signup form but no prompt renderer, so the
coordinator completed the loop inside `EngagementPrompts.tsx` itself:
at 30s (2nd+ visit, only if no draft/install prompt took the session
slot) it calls `requestPrompt("newsletter")`; the queue grants the slot
only if `canShowPrompt("newsletter")` passes, then renders a card that
links to `/settings` (where the real signup lives) — no form inside
the prompt. Dismiss calls `markPromptDismissed("newsletter")` (30-day
memory). The contract below still applies to any future renderer: do
not render on your own timing, do not add your own overlay,
exit-intent trigger, or second frequency cap — the queue's caps are
the only caps.

1. Import from `@/components/EngagementPrompts`:
   `canShowPrompt`, `markPromptShown`, `markPromptDismissed`,
   `requestPrompt`, and the `EngagementPromptType` type.
2. When its own moment arrives (its own delay/visit logic, if any),
   call `requestPrompt("newsletter")` — nothing else.
3. Render ONLY after receiving the
   `swalekhani:prompt-slot-granted` window event with
   `detail.type === "newsletter"`. The queue grants the slot only if
   `canShowPrompt("newsletter")` passes, and granting already calls
   `markPromptShown("newsletter")` (starts the 7-day global clock and
   consumes the session slot), so the newsletter component must NOT
   call `markPromptShown` itself on grant.
4. On dismiss (close / "Not now"), call
   `markPromptDismissed("newsletter")` (30-day dismissal memory).
5. Do not add its own overlay, exit-intent trigger, or second
   frequency cap — the queue's caps are the only caps.

Event names (window `CustomEvent`s, `detail: { type }`):
- `swalekhani:prompt-request` — a prompt type asks for the slot.
- `swalekhani:prompt-slot-granted` — the queue grants it; render now.

## All localStorage / sessionStorage keys

| Key | Scope | Purpose |
|---|---|---|
| `swalekhani-engagement-visits` | localStorage | Visit count (bumped once per session) |
| `swalekhani-engagement-last-shown` | localStorage | Global last-shown timestamp — 7-day cap |
| `swalekhani-engagement-dismissed-install` | localStorage | Install dismissal timestamp — 30 days |
| `swalekhani-engagement-dismissed-draft` | localStorage | Draft dismissal timestamp — 7 days |
| `swalekhani-engagement-dismissed-newsletter` | localStorage | Newsletter dismissal timestamp — 30 days |
| `swalekhani-engagement-installed` | localStorage | `"1"` once the app is installed |
| `swalekhani-engagement-shown-this-session` | sessionStorage | One prompt per session |
| `swalekhani-engagement-visit-counted` | sessionStorage | Visit counted once per session |
| `swalekhani-studio-draft-v1` | localStorage | The studio draft itself (owned by `useLetterState.ts`, read-only here) |

No prompt state is ever sent to a server. Clearing site data resets
all caps — that is expected and acceptable.

## PWA installability (verified 2026-12-04, workstream 3)

- Manifest (`src/app/manifest.ts`): name, short_name, description,
  `start_url`/`scope`/`id` `/`, `display: standalone`,
  `theme_color`/`background_color` `#07090f`, portrait. Icons: 192px
  and 512px PNGs in **both** `purpose: "any"` and `purpose:
  "maskable"`. The "any" entries were missing before this pass —
  Chrome's installability check requires an "any" (or unspecified)
  192px + 512px icon, so the old maskable-only manifest could fail
  installability even though the files existed.
- Icons: `public/icon-192.png` is really 192×192, `public/icon-512.png`
  really 512×512, both PNG/RGBA; `public/apple-touch-icon.png` is
  180×180. All three exist and are referenced by the manifest and by
  `layout.tsx` metadata.
- Service worker (`public/sw.js`, registered by
  `src/components/PwaRegister.tsx`): `CACHE_NAME` bumped to
  `swalekhani-shell-v2` (old `v1` caches are deleted on activate).
  `APP_SHELL` fixed: `/tools` was a 308 redirect to `/templates`
  (see `next.config.ts`), so caching it stored a redirect, not a
  page — it is replaced by `/templates` and
  `/tools/letterpad-generator` (the studio). Install is now resilient:
  each shell URL is cached individually instead of one atomic
  `cache.addAll()`, so a single bad URL can no longer abort offline
  support. `PwaRegister` also checks for worker updates when the tab
  becomes visible again (throttled to once an hour).
- Offline page (`src/app/offline/`): exists (`page.tsx` +
  `OfflineContent.tsx`), is in `APP_SHELL`, and is the fallback for
  failed navigations in the worker's fetch handler.

### Known mismatches / not verified (flagged, not silently fixed)

- **Dark PWA colours vs light calm taste.** `theme_color` /
  `background_color` are `#07090f` (near-black) and `layout.tsx`
  `viewport.themeColor` is `#0a0d13`, while the site defaults to a
  light theme (`#faf8f3`) and Sanket's taste is calm/light. Kept
  deliberately — changing the splash colour is a branding decision,
  not a PWA fix. If the call is to go light, change both manifest
  colours and `viewport.themeColor` to `#faf8f3`.
- **Maskable icons have transparent corners.** Both icon PNGs are
  fully transparent at the corners, so as maskable icons the artwork
  is cropped to the safe zone and the corners show the background
  colour. A proper maskable icon needs full-bleed opaque artwork —
  that needs a design export, not a code change, so the files were
  left untouched.
- **Not verifiable without a phone/browser:** the real
  `beforeinstallprompt` flow on Android/Chrome, the iOS Safari
  Add-to-Home-Screen steps, the install banner actually appearing,
  the offline page loading with the network off, and the new
  `swalekhani-shell-v2` cache replacing `v1` on a device that already
  visited. All of these need a real device check; the code paths
  were verified by reading the code and by `tsc` only.
