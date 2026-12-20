import Image from "next/image"

import { listCategories } from "@lib/data/categories"
import { getDisplay, type OfferPage } from "@lib/data/kc"
import { listEveryProduct, listProducts } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { canOptimise } from "@lib/util/banner-image"
import { toCatalogItem } from "@lib/util/catalog-item"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { jsonLd } from "@lib/util/json-ld"
import { HttpTypes } from "@medusajs/types"
import Catalog from "@modules/catalog/catalog"
import CatalogHero from "@modules/catalog/hero"
import { categoryCatalogTheme, themeStyle } from "@modules/catalog/theme"
import CtaButton from "@modules/common/components/cta-button"

/** the offer band's colours: the shop's deep green with white words, so an offer looks different from a category */
const BAND = { bg: "#0D331D", fg: "#FFFFFF" }

/** The products the owner ticked, in the order ticked, read 100 at a time (a long list of ids does not fit one address). */
async function chosen(countryCode: string, ids: string[]) {
  const pages = await Promise.all(
    Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) =>
      listProducts({ countryCode, queryParams: { id: ids.slice(i * 100, i * 100 + 100), limit: 100 } }).then((r) => r.response.products)
    )
  )
  const byId = new Map(pages.flat().map((p) => [p.id, p]))
  // a product that was deleted or taken off the website simply drops out
  return ids.map((id) => byId.get(id)).filter((p): p is HttpTypes.StoreProduct => !!p)
}

/** A whole category's products (its subcategories' too, like the category page), newest first. */
async function ofCategory(countryCode: string, id: string) {
  const [cat] = await listCategories({ id: [id] })
  if (!cat) return []
  return listEveryProduct({ countryCode, queryParams: { category_id: [cat.id, ...(cat.category_children ?? []).map((c) => c.id)] } })
}

/**
 * An offer page (admin Offer pages, /offers/<address>): the owner's picture when there is one, a deep-green band with the name, and the
 * shared catalogue (filters, sort, grid / list) holding the ticked products in the order ticked, then a chosen category's. A page that is
 * not live (switched off, not started, over) says so and points to the shop instead of showing products.
 */
export default async function OfferTemplate({ offer, countryCode }: { offer: OfferPage; countryCode: string }) {
  const [t, display] = await Promise.all([getT(), getDisplay()])
  const crumbs = [{ label: offer.title, href: `/offers/${offer.handle}` }]

  if (offer.state !== "live") {
    return (
      <section style={{ background: BAND.bg, color: BAND.fg }}>
        <div className="content-container flex min-h-[60dvh] flex-col items-start justify-center gap-4 py-16" data-testid="offer-over">
          <h1 className="kc-head text-[40px] leading-[1] small:text-[72px]">{offer.title}</h1>
          <p className="max-w-prose text-[18px] font-medium small:text-[20px]">
            {offer.state === "scheduled"
              ? t("This offer has not started yet. Come back soon.", "এই অফার এখনো শুরু হয়নি। শীঘ্রই আবার আসুন।")
              : t("This offer is over. Thank you for shopping with us.", "এই অফার শেষ হয়ে গেছে। আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।")}
          </p>
          <CtaButton href="/store">{t("See every product", "সব পণ্য দেখুন")}</CtaButton>
        </div>
      </section>
    )
  }

  const ids = offer.product_ids ?? []
  // no `.catch`: a failed list is an error page (never cached, reported), not an empty offer
  const [picked, more] = await Promise.all([ids.length ? chosen(countryCode, ids) : [], offer.category_id ? ofCategory(countryCode, offer.category_id) : []])
  const seen = new Set(picked.map((p) => p.id))
  const products = [...picked, ...more.filter((p) => !seen.has(p.id))]
  const rows = products.map((p) => toCatalogItem(p, () => []))
  const items = rows.map((r) => r.item)
  const sale = Math.round(Math.max(0, ...rows.map((r) => r.saving)))

  const origin = getBaseURL().replace(/\/$/, "")
  const url = (path: string) => `${origin}${publicPath(countryCode, path)}`
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: offer.title,
    url: url(`/offers/${offer.handle}`),
    ...(offer.intro ? { description: offer.intro } : {}),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.slice(0, 24).map((i, n) => ({ "@type": "ListItem", position: n + 1, url: url(`/products/${i.handle}`), name: i.title })),
    },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      {offer.image && (
        <div className="content-container pt-4 small:pt-6">
          <Image src={offer.image} alt={offer.title} width={1600} height={500} priority fetchPriority="high" unoptimized={!canOptimise(offer.image)} sizes="(min-width: 1488px) 1440px, calc(100vw - 48px)" className="h-auto w-full rounded-[20px] small:rounded-[28px]" data-testid="offer-picture" />
        </div>
      )}
      <CatalogHero
        countryCode={countryCode}
        crumbs={crumbs}
        title={offer.title}
        blurb={offer.intro}
        count={items.length}
        sale={sale}
        images={offer.image ? [] : items.filter((i) => i.thumbnail).slice(0, 3).map((i) => ({ src: i.thumbnail!, alt: i.title }))}
        bg={BAND.bg}
        fg={BAND.fg}
      />
      <Catalog listId={`offer_${offer.handle}`}
        key={offer.handle}
        items={items}
        kinds={[]}
        initialSort="picked"
        theme={themeStyle(categoryCatalogTheme(null))}
        testId="offer-container"
        mark={display.photo_mark}
        text={{
          title: offer.title,
          crumbHref: "/store",
          crumbHint: t("See every product", "সব পণ্য দেখুন"),
          empty: t("No products match these filters.", "এই ফিল্টারে কোনো পণ্য নেই।"),
          done: t("That's all {n} products", "এই {n}টিই পণ্য"),
        }}
      />
    </>
  )
}
