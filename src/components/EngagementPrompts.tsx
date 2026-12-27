"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// ─────────────────────────────────────────────────────────────
// EngagementPrompts — the ONE prompt queue for Swalekhani.
// ─────────────────────────────────────────────────────────────
// Calm, dismissible prompts only: install (Android/desktop via
// beforeinstallprompt, iOS via Add-to-Home-Screen steps),
// continue-your-draft, and newsletter (a card linking to
// /settings, where the real signup lives — no form inside the
// prompt itself). The newsletter slot is granted through the same
// queue (requestPrompt → slot-granted event), so prompts can
// never stack.
//
// Hard caps (see docs/engagement-caps.md for the full table):
//  • at most ONE prompt per session (sessionStorage flag)
//  • at most ONE prompt per 7 days across ALL types (global key)
//  • never on the first visit, never immediately on load
//    (install: 2nd+ visit + 30s; draft: 2nd+ visit + 15s)
//  • every prompt has a visible close; dismissal is remembered
//    (install 30 days, draft/newsletter 7–30 days per type)
//  • no overlay/backdrop, no exit-intent, no fake buttons

export type EngagementPromptType = "install" | "draft" | "newsletter";

export const ENGAGEMENT_KEYS = {
  /** Total visits; incremented once per session. */
  visits: "swalekhani-engagement-visits",
  /** Global last-shown timestamp (ms) — any prompt type. 7-day cap. */
  lastShown: "swalekhani-engagement-last-shown",
  /** Per-type dismissal timestamp, e.g. …-dismissed-install. */
  dismissedPrefix: "swalekhani-engagement-dismissed-",
  /** Set when the app is actually installed (appinstalled event). */
  installed: "swalekhani-engagement-installed",
} as const;

/** Session-only: one prompt per session, any type. */
const SESSION_SHOWN_KEY = "swalekhani-engagement-shown-this-session";
/** Session-only: the visit counter is bumped once per session. */
const SESSION_COUNTED_KEY = "swalekhani-engagement-visit-counted";

/** The studio draft autosave key (owned by src/hooks/useLetterState.ts). */
const DRAFT_KEY = "swalekhani-studio-draft-v1";
const STUDIO_PATH = "/tools/letterpad-generator";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Global cap: at most one prompt of any type per 7 days. */
export const GLOBAL_COOLDOWN_MS = 7 * DAY_MS;
/** Per-type dismissal memory: install 30d, draft 7d, newsletter 30d. */
export const DISMISS_COOLDOWN_MS: Record<EngagementPromptType, number> = {
  install: 30 * DAY_MS,
  draft: 7 * DAY_MS,
  newsletter: 30 * DAY_MS,
};
/** Minimum visits before any prompt may appear (never 1st visit). */
export const MIN_VISITS = 2;
/** Delay after page load before a prompt may appear. */
export const SHOW_DELAY_MS: Record<EngagementPromptType, number> = {
  install: 30_000,
  draft: 15_000,
  newsletter: 30_000,
};

function readNumber(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function sessionFlag(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function setSessionFlag(key: string) {
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    /* private mode — caps degrade to the localStorage ones */
  }
}

/**
 * Shared gate every prompt type must pass (workstream 4: call this
 * before showing the newsletter prompt, and call markPromptShown /
 * markPromptDismissed around it). Returns false when a prompt
 * already showed this session, when any prompt showed in the last
 * 7 days, or when this type was dismissed within its own window.
 */
export function canShowPrompt(type: EngagementPromptType): boolean {
  if (typeof window === "undefined") return false;
  if (sessionFlag(SESSION_SHOWN_KEY)) return false;
  const lastShown = readNumber(ENGAGEMENT_KEYS.lastShown);
  if (lastShown !== null && Date.now() - lastShown < GLOBAL_COOLDOWN_MS) return false;
  const dismissed = readNumber(`${ENGAGEMENT_KEYS.dismissedPrefix}${type}`);
  if (dismissed !== null && Date.now() - dismissed < DISMISS_COOLDOWN_MS[type]) return false;
  if (readNumber(ENGAGEMENT_KEYS.installed) === 1 && type === "install") return false;
  return true;
}

/** Record that a prompt of this type was shown (starts the 7-day global cap). */
export function markPromptShown(type: EngagementPromptType): void {
  try {
    window.localStorage.setItem(ENGAGEMENT_KEYS.lastShown, String(Date.now()));
    void type;
  } catch {
    /* ignore */
  }
  setSessionFlag(SESSION_SHOWN_KEY);
}

/** Record that the user dismissed a prompt of this type. */
export function markPromptDismissed(type: EngagementPromptType): void {
  try {
    window.localStorage.setItem(
      `${ENGAGEMENT_KEYS.dismissedPrefix}${type}`,
      String(Date.now())
    );
  } catch {
    /* ignore */
  }
  setSessionFlag(SESSION_SHOWN_KEY);
}

/**
 * Ask the queue for the one prompt slot. Workstream 4 (newsletter)
 * calls requestPrompt("newsletter") when its own timing says the
 * moment is right; this component grants the slot only if the caps
 * allow, then fires a "swalekhani:prompt-slot-granted" event with
 * { type } — the newsletter component renders only on that event.
 * Install/draft are handled internally and never need this.
 */
export function requestPrompt(type: EngagementPromptType): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("swalekhani:prompt-request", { detail: { type } })
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isAppleDevice = /iphone|ipad|ipod/i.test(ua);
  // iPadOS 13+ reports as Macintosh; touch points distinguish it.
  const isIpadOs =
    /macintosh/i.test(ua) &&
    typeof window.navigator.maxTouchPoints === "number" &&
    window.navigator.maxTouchPoints > 1;
  // CriOS/FxiOS/EdgiOS are Chromium/Firefox on iOS: no Safari
  // beforeinstallprompt and no Add-to-Home-Screen in the same place.
  const isNonSafariIos = /crios|fxios|edgios/i.test(ua);
  return (isAppleDevice || isIpadOs) && !isNonSafariIos;
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

/** True only when a real, user-typed draft exists in localStorage. */
function hasRealDraft(): { summary: string } | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as { form?: Record<string, unknown> };
    const form = draft?.form;
    if (!form || typeof form !== "object") return null;
    // Defaults that do NOT count as a draft: salutation "Sir",
    // closing "Yours faithfully", and the auto-seeded date (dt).
    const meaningful = ["body", "sub", "toD", "toA", "sn", "h1", "e1", "ph", "em"];
    const filled = meaningful.filter(
      (k) => typeof form[k] === "string" && (form[k] as string).trim().length > 0
    );
    if (filled.length === 0) return null;
    const body = typeof form.body === "string" ? form.body.trim() : "";
    const subject = typeof form.sub === "string" ? form.sub.trim() : "";
    const summary = subject || (body.length > 60 ? `${body.slice(0, 60)}…` : body) || "your letter";
    return { summary };
  } catch {
    return null; // corrupted draft — treat as no draft, never crash
  }
}

function getVisitCount(): number {
  return readNumber(ENGAGEMENT_KEYS.visits) ?? 0;
}

export default function EngagementPrompts() {
  const [active, setActive] = useState<"install" | "draft" | "newsletter" | null>(null);
  const [draftSummary, setDraftSummary] = useState("");
  const [isIos, setIsIos] = useState(false);
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);
  const shownRef = useRef(false);

  const show = useCallback((type: "install" | "draft", summary = "") => {
    if (shownRef.current) return;
    if (!canShowPrompt(type)) return;
    shownRef.current = true;
    if (summary) setDraftSummary(summary);
    markPromptShown(type);
    setActive(type);
  }, []);

  const dismiss = useCallback((type: EngagementPromptType) => {
    markPromptDismissed(type);
    setActive(null);
  }, []);

  useEffect(() => {
    // Visit counting: once per session, so MIN_VISITS means a real
    // return visit, not a reload.
    if (!sessionFlag(SESSION_COUNTED_KEY)) {
      setSessionFlag(SESSION_COUNTED_KEY);
      try {
        window.localStorage.setItem(
          ENGAGEMENT_KEYS.visits,
          String(getVisitCount() + 1)
        );
      } catch {
        /* ignore */
      }
    }
    setIsIos(isIosDevice());

    const onBeforeInstall = (e: Event) => {
      // Hold the browser event so the calm custom card can trigger
      // it later; the browser's own mini-infobar is suppressed.
      e.preventDefault();
      deferredPrompt.current = e as BeforeInstallPromptEvent;
    };
    const onInstalled = () => {
      try {
        window.localStorage.setItem(ENGAGEMENT_KEYS.installed, "1");
      } catch {
        /* ignore */
      }
      deferredPrompt.current = null;
      setActive((cur) => (cur === "install" ? null : cur));
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // Newsletter slot requests: granted here, then this component
    // renders the newsletter card itself (linking to /settings).
    const onPromptRequest = (e: Event) => {
      const type = (e as CustomEvent<{ type?: EngagementPromptType }>).detail?.type;
      if (type !== "newsletter") return;
      if (shownRef.current || active !== null) return;
      if (!canShowPrompt("newsletter")) return;
      shownRef.current = true;
      markPromptShown("newsletter");
      window.dispatchEvent(
        new CustomEvent("swalekhani:prompt-slot-granted", {
          detail: { type: "newsletter" },
        })
      );
    };
    const onSlotGranted = (e: Event) => {
      const type = (e as CustomEvent<{ type?: EngagementPromptType }>).detail?.type;
      if (type !== "newsletter") return;
      if (shownRef.current && active === null) setActive("newsletter");
    };
    window.addEventListener(
      "swalekhani:prompt-request",
      onPromptRequest as EventListener
    );
    window.addEventListener(
      "swalekhani:prompt-slot-granted",
      onSlotGranted as EventListener
    );

    // Draft first (15s): it is the most useful prompt, and only
    // fires when a real draft exists and we are NOT already on the
    // studio page (the studio auto-restores the draft there, so a
    // prompt would be noise). Install follows at 30s.
    const draftTimer = window.setTimeout(() => {
      if (getVisitCount() < MIN_VISITS) return;
      if (window.location.pathname.startsWith(STUDIO_PATH)) return;
      const draft = hasRealDraft();
      if (draft) show("draft", draft.summary);
    }, SHOW_DELAY_MS.draft);

    const installTimer = window.setTimeout(() => {
      if (getVisitCount() < MIN_VISITS) return;
      if (isStandalone()) return;
      if (readNumber(ENGAGEMENT_KEYS.installed) === 1) return;
      if (deferredPrompt.current || isIosDevice()) show("install");
    }, SHOW_DELAY_MS.install);

    // Newsletter last (30s, after draft/install had their chance):
    // only fires when nothing else took the session slot.
    const newsletterTimer = window.setTimeout(() => {
      if (getVisitCount() < MIN_VISITS) return;
      requestPrompt("newsletter");
    }, SHOW_DELAY_MS.newsletter);

    return () => {
      window.clearTimeout(draftTimer);
      window.clearTimeout(installTimer);
      window.clearTimeout(newsletterTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(
        "swalekhani:prompt-request",
        onPromptRequest as EventListener
      );
      window.removeEventListener(
        "swalekhani:prompt-slot-granted",
        onSlotGranted as EventListener
      );
    };
  }, [active, show]);

  const installNow = useCallback(async () => {
    const deferred = deferredPrompt.current;
    if (!deferred) return; // iOS: no programmatic install exists
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") {
        try {
          window.localStorage.setItem(ENGAGEMENT_KEYS.installed, "1");
        } catch {
          /* ignore */
        }
      } else {
        markPromptDismissed("install");
      }
    } catch {
      /* prompt failed — leave the card dismissible, nothing breaks */
    }
    deferredPrompt.current = null;
    setActive(null);
  }, []);

  if (active === null) return null;

  const title =
    active === "install"
      ? "Add Swalekhani to your home screen"
      : active === "newsletter"
        ? "Letter tips by email, once a month"
        : "Continue your draft?";
  const primaryBtn =
    "inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.7)] transition hover:bg-[#115e59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 active:scale-[0.99]";
  const secondaryBtn =
    "inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#0f766e]/20 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#0f766e]/40 hover:text-[#115e59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 dark:bg-white/5 dark:text-slate-100";
  const bodyText =
    "mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300";

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={
        active === "install"
          ? "Install Swalekhani"
          : active === "newsletter"
            ? "Newsletter"
            : "Continue your draft"
      }
      style={{ fontFamily: "var(--font-poppins), Poppins, sans-serif" }}
      className="fixed bottom-4 inset-x-4 z-50 mx-auto w-auto max-w-[calc(100vw-2rem)] overflow-hidden rounded-[1.4rem] border border-[#0f766e]/15 bg-[#fff8ee] text-slate-800 shadow-[0_20px_45px_-18px_rgba(15,60,55,0.35)] sm:inset-x-auto sm:right-4 sm:mx-0 sm:w-[23rem] dark:border-white/10 dark:bg-[#12211f] dark:text-slate-100"
    >
      <div className="h-1 bg-gradient-to-r from-[#0f766e] via-[#14b8a6] to-[#f4a259]" />
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo4-icon-192.png"
            alt=""
            className="h-12 w-12 shrink-0 rounded-2xl bg-white object-contain p-1 ring-1 ring-[#0f766e]/15"
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0f766e] dark:text-teal-300">
              Swalekhani
            </p>
            <p className="mt-0.5 text-[15px] font-semibold leading-snug">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dismiss(active)}
            aria-label="Dismiss"
            className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl leading-none text-slate-400 transition hover:bg-white hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            ×
          </button>
        </div>

        {active === "install" && !isIos && (
          <>
            <p className={bodyText}>
              Open letters faster, even offline. No account, nothing to
              download from a store.
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={installNow} className={primaryBtn}>
                Install app
              </button>
              <button
                type="button"
                onClick={() => dismiss("install")}
                className={secondaryBtn}
              >
                Not now
              </button>
            </div>
          </>
        )}

        {active === "install" && isIos && (
          <>
            <p className={bodyText}>
              On iPhone or iPad, tap{" "}
              <span className="rounded-md bg-white px-1.5 py-0.5 font-semibold text-[#115e59] ring-1 ring-[#0f766e]/15 dark:bg-white/10 dark:text-teal-200">
                Share
              </span>{" "}
              in Safari, then{" "}
              <span className="rounded-md bg-white px-1.5 py-0.5 font-semibold text-[#115e59] ring-1 ring-[#0f766e]/15 dark:bg-white/10 dark:text-teal-200">
                Add to Home Screen
              </span>
              . That is all — there is no App Store download.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => dismiss("install")}
                className={primaryBtn}
              >
                Got it
              </button>
            </div>
          </>
        )}

        {active === "newsletter" && (
          <>
            <p className={bodyText}>
              One short email a month — new letter templates and writing
              tips. Nothing else, and you can unsubscribe in one click.
            </p>
            <div className="mt-4 flex gap-2">
              <a href="/settings" className={primaryBtn}>
                See settings
              </a>
              <button
                type="button"
                onClick={() => dismiss("newsletter")}
                className={secondaryBtn}
              >
                Not now
              </button>
            </div>
          </>
        )}

        {active === "draft" && (
          <>
            <p className={bodyText}>
              You have an unsent draft saved in this browser:
            </p>
            <p className="mt-2 line-clamp-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-medium leading-relaxed text-slate-700 ring-1 ring-[#0f766e]/10 dark:bg-white/5 dark:text-slate-100">
              {draftSummary}
            </p>
            <div className="mt-4 flex gap-2">
              <a href={STUDIO_PATH} className={primaryBtn}>
                Continue draft
              </a>
              <button
                type="button"
                onClick={() => dismiss("draft")}
                className={secondaryBtn}
              >
                Not now
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
