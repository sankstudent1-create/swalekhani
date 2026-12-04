import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Swalekhani - AI Letterpad Generator",
    short_name: "Swalekhani",
    description:
      "AI-powered letterpad and document generator for corporate, business, and personal letters.",
    id: "/",
    scope: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#07090f",
    theme_color: "#07090f",
    orientation: "portrait",
    icons: [
      // "any" purpose first: Chrome's installability check requires at
      // least one 192px and one 512px icon with purpose "any" (or
      // unspecified). The previous manifest listed maskable only, which
      // can fail the installability check even though the files exist.
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

// NOTE (2026-12-04, workstream 3): theme_color / background_color are
// still the dark brand colours (#07090f), while Sanket's taste — and
// the site's default light theme (#faf8f3) — is calm and light. The
// dark splash colour was kept deliberately: changing it is a branding
// call, not a PWA fix. If the brand decision is to go light, change
// both colours (and layout.tsx `viewport.themeColor`) to #faf8f3.
// Also note: icon-192.png / icon-512.png have fully transparent
// corners, so as maskable icons the artwork is cropped to the safe
// zone and the corners show the background colour. For a proper
// maskable icon the artwork should fill the full bleed with an
// opaque background; the files were NOT regenerated here — that
// needs a design export, not a code change.
