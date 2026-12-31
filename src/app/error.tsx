"use client";

import { useEffect } from "react";

// Catches client-side exceptions (including ChunkLoadError after a
// deploy, when an old tab/cached page asks for a deleted JS chunk)
// and shows a calm recovery screen instead of Next.js's default
// "Application error" page. Chunk errors auto-reload once — the
// reload fetches the new build — guarded so it can never loop.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const message = `${error?.name ?? ""} ${error?.message ?? ""}`;
    const isChunkError =
      /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
        message
      );
    if (!isChunkError) return;
    try {
      const KEY = "swalekhani-chunk-reload-at";
      const last = Number(window.sessionStorage.getItem(KEY) ?? 0);
      if (Date.now() - last < 60_000) return; // already tried: no loop
      window.sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    } catch {
      // Storage unavailable: leave the manual button below.
    }
  }, [error]);

  return (
    <main
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem 1rem",
        background: "#fff8ee",
        fontFamily: "Poppins, system-ui, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: 420,
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e7e5e4",
          borderRadius: 20,
          padding: "2rem 1.5rem",
          textAlign: "center",
          boxShadow: "0 10px 30px rgba(15,118,110,0.08)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo4-icon-192.png"
          alt="Swalekhani"
          width={56}
          height={56}
          style={{ borderRadius: 14, margin: "0 auto 1rem" }}
        />
        <h1 style={{ fontSize: "1.25rem", color: "#0f172a", margin: "0 0 0.5rem" }}>
          Something went wrong
        </h1>
        <p style={{ color: "#475569", fontSize: "0.95rem", lineHeight: 1.6, margin: "0 0 1.25rem" }}>
          This can happen when the site was just updated. Reloading the
          page usually fixes it. Your saved work is safe.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            background: "#0f766e",
            color: "#ffffff",
            border: "none",
            borderRadius: 999,
            padding: "0.75rem 1.75rem",
            fontSize: "1rem",
            fontWeight: 600,
            cursor: "pointer",
            minHeight: 48,
            width: "100%",
          }}
        >
          Reload page
        </button>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            background: "transparent",
            color: "#0f766e",
            border: "1px solid #0f766e",
            borderRadius: 999,
            padding: "0.65rem 1.5rem",
            fontSize: "0.95rem",
            fontWeight: 600,
            cursor: "pointer",
            minHeight: 44,
            width: "100%",
            marginTop: "0.75rem",
          }}
        >
          Try again without reloading
        </button>
      </div>
    </main>
  );
}
