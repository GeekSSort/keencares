import { getBaseURL } from "@lib/util/env"
import { Metadata, Viewport } from "next"
import Pwa from "@modules/layout/components/app-shell/pwa"
import { THEME_SCRIPT } from "@modules/layout/components/theme/theme-script"
// Self-hosted fonts (no Google request): Anek Bangla for the big headlines
// (Bangla + Latin, variable width), Hind Siliguri for body text.
import "@fontsource-variable/anek-bangla/wdth.css"
import "@fontsource/hind-siliguri/400.css"
import "@fontsource/hind-siliguri/500.css"
import "@fontsource/hind-siliguri/600.css"
import "@fontsource/hind-siliguri/700.css"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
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
  appleWebApp: { capable: true, title: "KeenCares", statusBarStyle: "default" },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets bottom bars sit above the iPhone home indicator
  themeColor: "#009245",
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT may add class="dark" before React hydrates
    <html lang="en" data-mode="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans text-blk-ink bg-white antialiased">
        <main className="relative">{props.children}</main>
        <Pwa />
      </body>
    </html>
  )
}
