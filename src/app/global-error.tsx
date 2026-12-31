"use client";

import { useEffect } from "react";

// Last-resort boundary for errors in the root layout itself.
// Same chunk-error auto-reload-once behaviour as error.tsx.
export default function GlobalError({
  error,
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
      if (Date.now() - last < 60_000) return;
      window.sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    } catch {
      // Leave the manual button below.
    }
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem 1rem",
          background: "#fff8ee",
          fontFamily: "Poppins, system-ui, sans-serif",
          boxSizing: "border-box",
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
          }}
        >
          <h1 style={{ fontSize: "1.25rem", color: "#0f172a", margin: "0 0 0.5rem" }}>
            Something went wrong
          </h1>
          <p style={{ color: "#475569", fontSize: "0.95rem", lineHeight: 1.6, margin: "0 0 1.25rem" }}>
            This can happen when the site was just updated. Reloading
            the page usually fixes it. Your saved work is safe.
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
        </div>
      </body>
    </html>
  );
}
