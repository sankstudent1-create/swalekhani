"use client";

import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;
    let lastUpdateCheck = 0;

    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        // Pick up a new service worker (e.g. a cache-list change)
        // when the user comes back to the tab, instead of only on
        // the next cold load. Throttled to at most once an hour.
        const checkForUpdate = () => {
          const now = Date.now();
          if (now - lastUpdateCheck < 60 * 60 * 1000) return;
          lastUpdateCheck = now;
          registration.update().catch(() => {
            // Offline or unsupported — the old worker keeps serving.
          });
        };
        document.addEventListener("visibilitychange", () => {
          if (!cancelled && !document.hidden) checkForUpdate();
        });
        // Also check once on load: after a deploy, a returning
        // visitor should pick up the new worker (and its cache
        // purge) immediately, not an hour later. The new worker
        // skipWaiting + clients.claims, and chunk errors are
        // recovered by the error boundary's one-time reload.
        checkForUpdate();
      })
      .catch(() => {
        // Ignore registration failures in unsupported or local cases.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
