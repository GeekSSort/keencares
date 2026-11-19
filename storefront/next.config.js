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

const nextConfig = {
  // Let devices using the configured shop address load development scripts.
  allowedDevOrigins: process.env.NEXT_PUBLIC_BASE_URL
    ? [new URL(process.env.NEXT_PUBLIC_BASE_URL).hostname]
    : [],
  reactStrictMode: true,
  // no floating "N" badge in development: it sits on top of the phone tab bar
  devIndicators: false,
  poweredByHeader: false,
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
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ]
  },
  // Small, self-contained server bundle for Docker / VPS deploys
  output: "standalone",
  // Review photos are sent through a server action (shrunk in the browser first)
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    // Next 16 only allows quality 75 by default; the starter's thumbnails use 50
    qualities: [50, 75],
    // widths a picture may be resized to: a phone (393 wide at 2.75x is about 1080, an iPhone at 3x about 1170), a laptop and a wide screen.
    // Next's default list has 8 (up to 3840), and every picture's srcset repeated all of them: about 260 KB of the 1.1 MB home page.
    deviceSizes: [640, 828, 1080, 1200, 1440],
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
