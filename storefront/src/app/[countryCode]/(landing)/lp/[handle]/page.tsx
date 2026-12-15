import { getAdPage } from "@lib/data/ad-pages"
import { listProducts } from "@lib/data/products"
import AdPageTemplate from "@modules/ad-page/template"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = { params: Promise<{ countryCode: string; handle: string }> }

// Ad pages are for ads, not search engines: never indexed, and the product page is the one to rank (`canonical`)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params
  const page = await getAdPage(handle)
  if (!page) notFound()
  return {
    title: page.title,
    description: page.active ? page.subline || page.title : page.title,
    robots: { index: false, follow: false },
  }
}

export default async function AdPageRoute({ params }: Props) {
  const { countryCode, handle } = await params
  const page = await getAdPage(handle)
  if (!page) notFound()
  if (!page.active) return <Ended title={page.title} lang="bn" />
  const { response } = await listProducts({ countryCode, queryParams: { id: [page.product_id], limit: 1 } })
  const product = response.products[0]
  if (!product) return <Ended title={page.title} lang={page.lang} />
  return <AdPageTemplate page={page} product={product} />
}

/** A page that is switched off, or whose product is gone: an ad may still point at it, so it says so and offers the shop. */
function Ended({ title, lang }: { title: string; lang: "bn" | "en" }) {
  const t = (en: string, bn: string) => (lang === "bn" ? bn : en)
  return (
    <main className="kc-light flex min-h-dvh flex-col items-center justify-center bg-[#0D331D] px-6 text-center text-white" data-testid="ad-page-ended">
      <img src="/keencares-logo.svg" alt="KeenCares" className="h-9 w-auto brightness-0 invert" width={2000} height={567} />
      <h1 className="kc-shout kc-bn mt-8 text-[34px] leading-tight">{t("This offer has ended", "এই অফারটি শেষ হয়েছে")}</h1>
      <p className="mt-3 max-w-[420px] text-[17px] text-white/80">{title}</p>
      <LocalizedClientLink href="/" className="mt-8 flex h-14 items-center rounded-full bg-[#E0FA58] px-8 text-[18px] font-bold text-[#0E281A]">{t("See the shop", "দোকান দেখুন")}</LocalizedClientLink>
    </main>
  )
}
