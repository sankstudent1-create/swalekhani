// ─────────────────────────────────────────────
// components/letterpad/StudioIntro.tsx
// ─────────────────────────────────────────────
// Studio opening animation (2026-12-11, his ask — first
// impression matters): when the studio opens, a star
// appears in the centre of the screen and a line types
// itself out under it in the current language ("An AI
// assistant is here to help you write"). Then the star
// flies to the corner and lands on the Ask AI pill, which
// pulses once — so the user learns where the AI lives
// without reading anything. Total time scales with the
// text length and stays short (about 2.5–3.5s).
// It never blocks work (pointer-events: none), shows once
// per full page load, and respects reduced-motion.
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { uiStrings, uiLangFor } from "@/lib/letterpad/uiStrings";
import styles from "./StudioIntro.module.css";

// Once per full page load: a reload replays the welcome, but
// navigating away and back inside the app does not nag again.
let introShownThisLoad = false;

type Phase = "waiting" | "typing" | "hold" | "fly" | "done";

export default function StudioIntro({ aiLang }: { aiLang?: string }) {
  const [phase, setPhase] = useState<Phase>("waiting");
  const [text, setText] = useState("");
  const [typed, setTyped] = useState(0);
  const [flyTransform, setFlyTransform] = useState<string>("");
  const starRef = useRef<HTMLDivElement>(null);
  const langRef = useRef(aiLang);
  langRef.current = aiLang;

  useEffect(() => {
    if (introShownThisLoad) {
      setPhase("done");
      return;
    }
    introShownThisLoad = true;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => {
      const id = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
    };

    // Small delay first: the studio paints, and a restored
    // draft's language (localStorage) has landed, so the line
    // types in the language the user actually uses.
    later(380, () => {
      const full = uiStrings(uiLangFor(langRef.current)).aiIntro;
      setText(full);
      if (reduced) {
        setTyped(full.length);
        setPhase("hold");
        later(1100, () => setPhase("done"));
        return;
      }
      setPhase("typing");
      // Grapheme-aware typing so Devanagari/Indic conjuncts and
      // vowel signs never appear half-formed.
      const graphemes =
        typeof Intl !== "undefined" && "Segmenter" in Intl
          ? Array.from(
              new (Intl as any).Segmenter(undefined, { granularity: "grapheme" }).segment(full),
              (s: any) => s.segment as string
            )
          : Array.from(full);
      // Typing time follows the text size (2026-12-12: slower,
      // so the user can actually read it as it types):
      // roughly 1.1–2.4s of typing, then a full read hold.
      const typeMs = Math.min(2400, Math.max(1100, graphemes.length * 48));
      const stepMs = typeMs / graphemes.length;
      graphemes.forEach((_, i) => {
        later(stepMs * (i + 1), () => setTyped(i + 1));
      });
      later(typeMs + 1600, () => {
        setPhase("hold");
        later(60, () => {
          // Fly: measure the star and the Ask AI pill, then
          // translate + shrink the star onto the pill.
          const star = starRef.current;
          const pill = document.querySelector<HTMLElement>("[data-ask-ai-trigger]");
          if (star && pill) {
            const s = star.getBoundingClientRect();
            const p = pill.getBoundingClientRect();
            const dx = p.left + p.width / 2 - (s.left + s.width / 2);
            const dy = p.top + p.height / 2 - (s.top + s.height / 2);
            setFlyTransform(`translate(${dx}px, ${dy}px) scale(0.42)`);
          }
          setPhase("fly");
          later(700, () => {
            // Land: the pill pulses once so the eye stays there.
            try {
              pill?.animate(
                [
                  { transform: "scale(1)", boxShadow: "0 6px 18px rgba(0,0,0,0.25)" },
                  { transform: "scale(1.14)", boxShadow: "0 0 0 10px rgba(234,124,40,0.35), 0 6px 18px rgba(0,0,0,0.25)" },
                  { transform: "scale(1)", boxShadow: "0 6px 18px rgba(0,0,0,0.25)" },
                ],
                { duration: 560, easing: "ease-out" }
              );
            } catch {
              /* WAAPI unavailable — the landing still reads fine */
            }
            later(180, () => setPhase("done"));
          });
        });
      });
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
    // Mount-only: the intro is an opening moment, not a
    // reaction to later language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "done" || phase === "waiting") return null;

  const graphemes =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? Array.from(
          new (Intl as any).Segmenter(undefined, { granularity: "grapheme" }).segment(text),
          (s: any) => s.segment as string
        )
      : Array.from(text);
  const shown = graphemes.slice(0, typed).join("");

  return (
    <div
      className={`${styles.overlay} ${phase === "fly" ? styles.overlayFading : ""}`}
      aria-hidden="true"
    >
      <div className={styles.centre}>
        <div
          ref={starRef}
          className={styles.starWrap}
          style={
            phase === "fly"
              ? { transform: flyTransform, transition: "transform 0.68s cubic-bezier(0.22, 0.9, 0.26, 1)" }
              : undefined
          }
        >
          <div className={styles.star}>
            <Sparkles size={34} strokeWidth={2.2} color="#fff" />
          </div>
          <span className={`${styles.spark} ${styles.sparkA}`}>✦</span>
          <span className={`${styles.spark} ${styles.sparkB}`}>✦</span>
        </div>
        <p className={`${styles.line} ${phase === "fly" ? styles.lineFading : ""}`}>
          {shown}
          {phase === "typing" && <span className={styles.caret} />}
        </p>
      </div>
    </div>
  );
}
