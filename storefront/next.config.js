const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

/**
 * @type {import('next').NextConfig}
 */
// Hostname of your public Medusa API (e.g. api.keencares.com) so product images
// uploaded to the backend can be optimised by next/image.
const MEDUSA_IMAGE_HOST = process.env.MEDUSA_IMAGE_HOSTNAME
// "http" only when the API is served from an IP and port with no certificate
const MEDUSA_IMAGE_PROTOCOL = process.env.MEDUSA_IMAGE_PROTOCOL || "https"

// Content-Security-Policy in REPORT-ONLY mode: the browser lists what it would have blocked in its console and blocks nothing, so a
// wrong guess cannot break the shop. Watch the console on the live site for a while, then rename the header to
// Content-Security-Policy (and tighten script-src, which still needs 'unsafe-inline' for the theme script and Next's own inline
// scripts, with nonces). Third parties: Google Tag Manager / Analytics, the Meta Pixel, YouTube (privacy mode) and the API host.
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : ""
// Who may show the shop inside a frame: the shop itself and, when statistics are set up, its own Umami address, because Umami draws a
// heatmap over the real page. Enforced (below), and there is no X-Frame-Options: that header cannot name a second address.
const FRAME_ANCESTORS = ["frame-ancestors 'self'", process.env.STATS_DOMAIN && `https://${process.env.STATS_DOMAIN}`].filter(Boolean).join(" ")
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  FRAME_ANCESTORS,
  "form-action 'self' https://*.sslcommerz.com https://*.bka.sh",
  `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net https://static.cloudflareinsights.com https://www.clarity.ms https://*.clarity.ms https://www.googleadservices.com https://googleads.g.doubleclick.net https://*.keencares.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN} https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://www.facebook.com https://connect.facebook.net https://cloudflareinsights.com https://*.clarity.ms https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://*.keencares.com`.replace(/\s+/g, " ").trim(),
  "frame-src https://www.youtube-nocookie.com https://www.google.com https://www.facebook.com https://www.googletagmanager.com https://td.doubleclick.net",
  "worker-src 'self'",
  "manifest-src 'self'",
].join("; ")

// NEXT_SERVER_ACTIONS_ENCRYPTION_KEY (optional, set on each Dokploy stack) keeps server action ids the same from one deploy to the
// next, so a page opened before a deploy can still add to the bag. Next needs base64 of 16, 24 or 32 bytes; a mistyped value
// would only fail when the first action runs, so it stops the build here instead. Empty = Next makes a random key per build.
const ACTION_KEY = process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY || ""
if (ACTION_KEY) {
  const bytes = /^[A-Za-z0-9+/]+={0,2}$/.test(ACTION_KEY) ? Buffer.from(ACTION_KEY, "base64").length : 0
  if (![16, 24, 32].includes(bytes)) {
    throw new Error(
      "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY must be base64 of 32 random bytes (make one with: openssl rand -base64 32)"
    )
  }
}

const nextConfig = {
  // Let devices using the configured shop address load development scripts.
  allowedDevOrigins: process.env.NEXT_PUBLIC_BASE_URL
    ? [new URL(process.env.NEXT_PUBLIC_BASE_URL).hostname]
    : [],
  reactStrictMode: true,
  // a stray console.log must not reach shoppers' consoles (audit test 19): production builds drop console.log and console.debug, and keep error, warn and
  // info (the opt-in [timing] logger in lib/util/timing.ts uses console.info)
  compiler: { removeConsole: { exclude: ["error", "warn", "info"] } },
  // no floating "N" badge in development: it sits on top of the phone tab bar
  devIndicators: false,
  poweredByHeader: false,
  // nothing in the shop links to /search (the search box and the site's SearchAction use /store?q=), but people and search engines try it
  // (it was a 404): send it to the product list, which keeps the ?q= the visitor typed
  //
  // The shop used to be Shopify, and Google still lists those addresses (Search Console, 19-20 Dec 2026: /blogs/news/<article> got
  // impressions and answered 404). Permanent redirects hand each old address to its new page so the ranking and the visitors follow.
  // Redirects run before the proxy, so these are plain addresses. A product address (/products/<handle>) is the same on both shops.
  async redirects() {
    return [
      { source: "/search", destination: "/store", permanent: false },
      // old blog: /blogs/news/<article> (any blog name) -> /blog/<article>; the blog's own pages and tag lists -> /blog
      { source: "/blogs/:blog/tagged/:tag*", destination: "/blog", permanent: true },
      { source: "/blogs/:blog/:slug+", destination: "/blog/:slug+", permanent: true },
      { source: "/blogs/:blog", destination: "/blog", permanent: true },
      { source: "/blogs", destination: "/blog", permanent: true },
      // Shopify's default pages and policies
      { source: "/pages/contact", destination: "/contact", permanent: true },
      { source: "/pages/contact-us", destination: "/contact", permanent: true },
      { source: "/pages/about", destination: "/about", permanent: true },
      { source: "/pages/about-us", destination: "/about", permanent: true },
      { source: "/pages/faq", destination: "/faq", permanent: true },
      { source: "/pages/faqs", destination: "/faq", permanent: true },
      { source: "/policies/refund-policy", destination: "/returns", permanent: true },
      { source: "/policies/shipping-policy", destination: "/delivery", permanent: true },
      { source: "/policies/privacy-policy", destination: "/privacy", permanent: true },
      { source: "/policies/terms-of-service", destination: "/terms", permanent: true },
      // the whole catalogue list, and Shopify's own sitemap files (/sitemap_products_1.xml and so on)
      { source: "/collections/all", destination: "/store", permanent: true },
      // Shopify also gives a product an address inside each collection it is opened from: the most shared kind of old link
      { source: "/collections/:collection/products/:handle", destination: "/products/:handle", permanent: true },
      { source: "/sitemap_:name", destination: "/sitemap.xml", permanent: true },
    ]
  },

  async headers() {
    return [
      // fonts and logos live in public/ and never change under the same name
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
      { source: "/:file(keencares-logo.svg|keencares-logo-dark.svg|icon.svg)", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
      // RFC 8288: tell agents where the machine-readable pieces are (the api-catalog file lists the API itself)
      {
        source: "/",
        headers: [{ key: "Link", value: '</.well-known/api-catalog>; rel="api-catalog", </llms.txt>; rel="describedby"; type="text/plain", </sitemap.xml>; rel="sitemap"; type="application/xml", </.well-known/ai-catalog.json>; rel="describedby"; type="application/json"' }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: FRAME_ANCESTORS },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
        ],
      },
    ]
  },
  // Small, self-contained server bundle for Docker / VPS deploys
  output: "standalone",
  // Review photos are sent through a server action (shrunk in the browser first)
  // agentUpgrade lets `next` hand security upgrades to a coding agent
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
    agentUpgrade: "security",
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    // Next 16 only allows quality 75 by default; the starter's thumbnails use 50
    qualities: [50, 75],
    // The widths a picture may be resized to. A picture whose `sizes` is a fixed size ("240px", "64px") with no `vw` in it gets EVERY width
    // here in its srcset, so the Next defaults (8 + 7 widths, up to 3840) put 15 long addresses on every card, menu thumbnail and cart
    // photo: 191 KB of the home page's 663 KB (measured 26 Nov 2026). Fewer, wider-spaced widths keep what a phone or a laptop really asks
    // for (640 and 828 for a phone at 2x to 3x, 1080 and 1920 for a wide screen, 64 to 384 for cards and thumbnails). If you add a width,
    // add it to `warm_cache` in deploy/dokploy-deploy.sh too.
    deviceSizes: [640, 828, 1080, 1920],
    imageSizes: [64, 128, 256, 384],
    // AVIF first, WebP for browsers without it: about a fifth smaller than WebP. The server has 6 vCPUs / 11 GB (checked with nproc), which is
    // plenty for the slower encoding; each size is made once and kept for a month (and cached again at Cloudflare). To go back, delete this line.
    formats: ["image/avif", "image/webp"],
    // product photos have a new file name whenever they change, so a resized copy can be kept for a month
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Next 16 blocks optimising images from private IPs. Allow it in local
    // development only (backend uploads are served from http://localhost:9000).
    // Set ALLOW_LOCAL_IMAGES=true to test a production build on your own machine.
    dangerouslyAllowLocalIP:
      process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_IMAGES === "true",
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        // Product photos imported from the Shopify store (keencares.com)
        protocol: "https",
        hostname: "cdn.shopify.com",
      },
      {
        protocol: "https",
        hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "medusa-server-testing.s3.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "medusa-server-testing.s3.us-east-1.amazonaws.com",
      },
      ...(MEDUSA_IMAGE_HOST
        ? [{ protocol: MEDUSA_IMAGE_PROTOCOL, hostname: MEDUSA_IMAGE_HOST }]
        : []),
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

module.exports = nextConfig
