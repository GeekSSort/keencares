import type { MetadataRoute } from "next"

const COUNTRY = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

/** Makes the shop installable ("Add to Home screen") and open full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KeenCares — Original Health & Beauty",
    short_name: "KeenCares",
    description: "Original supplements, healthcare and beauty with cash on delivery all over Bangladesh.",
    id: "/",
    start_url: `/${COUNTRY}?source=pwa`,
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#00873F",
    lang: "en-BD",
    categories: ["shopping", "health", "beauty"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Bundles & offers", url: `/${COUNTRY}/bundles`, icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Track my order", url: `/${COUNTRY}/track`, icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "My bag", url: `/${COUNTRY}/cart`, icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  }
}
