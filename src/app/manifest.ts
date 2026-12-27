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
    background_color: "#faf8f3",
    theme_color: "#faf8f3",
    orientation: "portrait",
    icons: [
      // "any" purpose first: Chrome's installability check requires at
      // least one 192px and one 512px icon with purpose "any" (or
      // unspecified). The previous manifest listed maskable only, which
      // can fail the installability check even though the files exist.
      {
        src: "/logo4-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logo4-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logo4-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/logo4-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

// NOTE (2026-12-04): theme_color / background_color are now the
// site's light #faf8f3 (was dark #07090f, kept deliberately until
// Sanket's call — the light site is the brand direction, so the
// splash matches the light theme; layout.tsx `viewport.themeColor`
// changed the same way). Also note: icon-192.png / icon-512.png
// have fully transparent corners, so as maskable icons the artwork
// is cropped to the safe zone and the corners show the background
// colour. For a proper maskable icon the artwork should fill the
// full bleed with an opaque background; the files were NOT
// regenerated here — that needs a design export, not a code change.
