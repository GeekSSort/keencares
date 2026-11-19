import { allowIndexing, getBaseURL } from "@lib/util/env"
import { Metadata, Viewport } from "next"
import Analytics from "@modules/layout/components/analytics"
import WebMcp from "@modules/layout/components/webmcp"
import Pwa from "@modules/layout/components/app-shell/pwa"
import { THEME_SCRIPT } from "@modules/layout/components/theme/theme-script"
import { LangProvider } from "@lib/i18n/client"
import { getLang, getT } from "@lib/i18n/server"
// Self-hosted fonts (no Google request): Anek Bangla for the big headlines
// (Bangla + Latin, variable width), Hind Siliguri for body text. Weight 500 is not shipped: font-medium
// (about 27 places) falls back to 400, which saves about 85 KB on a page that shows Bangla.
import "@fontsource/hind-siliguri/400.css"
import "@fontsource/hind-siliguri/600.css"
import "@fontsource/hind-siliguri/700.css"
// Asap Condensed: the home page and footer headings (Figma "KeenCares — Home"); Bangla falls back to Anek Bangla
import "@fontsource/asap-condensed/700.css"
import "@fontsource/asap-condensed/800.css"
import "../styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  ...(allowIndexing() ? {} : { robots: { index: false, follow: false } }),
  title: {
    default: "KeenCares | Original Healthcare, Supplements & Beauty in Bangladesh",
    template: "%s | KeenCares",
  },
  description:
    "Buy original imported supplements, healthcare, beauty and baby care products online in Bangladesh. Cash on delivery all over the country.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: { type: "website", siteName: "KeenCares" },
  appleWebApp: { capable: true, title: "KeenCares", statusBarStyle: "default" },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets bottom bars sit above the iPhone home indicator
  themeColor: "#00873F",
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const lang = await getLang()
  const t = await getT()
  return (
    // suppressHydrationWarning: THEME_SCRIPT may add class="dark" before React hydrates
    <html lang={lang} data-mode="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* the headline font's Latin file is used on every page; finding it late made the headlines jump when it arrived */}
        <link rel="preload" href="/fonts/anek-bangla-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans text-blk-ink bg-white antialiased" suppressHydrationWarning>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-blk-ink focus:px-5 focus:py-3 focus:font-bold focus:text-white">{t("Skip to content", "মূল অংশে যান")}</a>
        <LangProvider lang={lang}>
          <main id="main" tabIndex={-1} className="relative outline-none">{props.children}</main>
          <Pwa />
          <Analytics />
          <WebMcp />
        </LangProvider>
      </body>
    </html>
  )
}
