import { believableWas } from "@lib/util/old-price"
import { gtinOf } from "@lib/util/gtin"
import { timed } from "@lib/util/timing"
import { listCartPaymentMethods } from "@lib/data/payment"
import { onlinePaymentsLabel } from "@lib/util/payment-label"
import { getBaseURL } from "@lib/util/env"
import { SITE } from "@lib/site"
import { cleanSnippet, priceValidUntil } from "@lib/util/seo"
import { getT } from "@lib/i18n/server"
import React, { Suspense } from "react"

import { getBoughtTogether, getReviews } from "@lib/data/pdp"
import { benefitLines } from "@lib/util/benefit"
import { getDeliveryRules, getDisplay, getProductPage } from "@lib/data/kc"
import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import ProductActions from "@modules/products/components/product-actions"
import BoughtTogetherServer from "@modules/products/components/pdp/bought-together-server"
import BuyAccordion from "@modules/products/components/pdp/buy-accordion"
import DeliveryBox from "@modules/products/components/pdp/delivery-box"
import HelpBlock from "@modules/products/components/pdp/help-block"
import PromiseStrip from "@modules/products/components/pdp/promise-strip"
import PayChips from "@modules/products/components/pdp/pay-chips"
import WhyChoose from "@modules/products/components/pdp/why-choose"
import WhyKeenCares from "@modules/products/components/pdp/why-keencares"
import MediaGallery from "@modules/products/components/pdp/media-gallery"
import ProductDetails from "@modules/products/components/pdp/product-details"
import ProductFaq, { faqFor } from "@modules/products/components/pdp/product-faq"
import ProductRails from "@modules/products/components/pdp/product-rails"
import RecentlyViewed from "@modules/products/components/pdp/recently-viewed"
import Reviews, { MobileReviews } from "@modules/products/components/pdp/reviews"
import { SectionHead } from "@modules/mobile/list"
import SectionNav from "@modules/products/components/pdp/section-nav"
import { productVideos } from "@modules/products/components/pdp/video"
import VideoReels from "@modules/products/components/pdp/video-reels"
import BundleOffers from "@modules/bundles/components/bundle-offers"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"

import ProductActionsWrapper from "./product-actions-wrapper"
import { publicPath } from "@lib/util/country-path"
import { jsonLd } from "@lib/util/json-ld"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  images: HttpTypes.StoreProductImage[]
}

const ProductTemplate = async ({ product, region, countryCode, images }: ProductTemplateProps) => {
  if (!product || !product.id) {
    return notFound()
  }
  const t = await getT()

  const category = product.categories?.[0]
  const theme = themeFor(category?.handle)
  const videos = productVideos(product.metadata)
  // one round of backend calls instead of three (payment methods used to wait for the others, then for the FAQ)
  const [reviews, together, display, pageSettings, providers, faq, delivery] = await Promise.all([
    timed("product reviews", getReviews(product.id, { limit: 5 })),
    timed("product bought together", getBoughtTogether(product.id)),
    getDisplay(),
    getProductPage(),
    timed("product payment methods", listCartPaymentMethods(region.id)),
    faqFor(product),
    getDeliveryRules(),
  ])
  const { cheapestPrice } = getProductPrice({ product })
  const highlights = benefitLines(product.metadata?.kc_highlights)
  const mrp = believableWas(product.metadata?.kc_mrp as number | undefined, cheapestPrice?.calculated_price_number) || 0
  const pct =
    cheapestPrice?.price_type === "sale"
      ? Number(cheapestPrice.percentage_diff)
      : mrp > (cheapestPrice?.calculated_price_number ?? Infinity)
        ? Math.round(((mrp - cheapestPrice!.calculated_price_number) / mrp) * 100)
        : 0

  const base = getBaseURL().replace(/\/$/, "")
  const inStock = product.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0) ?? true
  const desc = cleanSnippet(product.description)
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title.replace(/\s+/g, " ").trim(), // imported names carried double spaces
    description: desc || undefined,
    image: images.map((i) => i.url).filter(Boolean),
    sku: product.variants?.[0]?.sku || undefined,
    // a genuine manufacturer barcode only (checked digit by digit), and only for a one-variant product: with several, each barcode
    // belongs to its own variant. The shop's own labels (prefix 20) are never sent to Google.
    ...(product.variants?.length === 1 ? { gtin: gtinOf(product.variants[0].barcode, product.variants[0].ean, product.variants[0].upc) } : {}),
    // the brand collection when there is one; no brand at all beats naming the shop as the maker of someone else's product
    brand: product.collection?.title ? { "@type": "Brand", name: product.collection.title } : undefined,
    ...(reviews.summary.count
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.summary.average, reviewCount: reviews.summary.count } }
      : {}),
    ...(cheapestPrice
      ? {
          offers: {
            "@type": "Offer",
            url: `${base}${publicPath(countryCode, `/products/${product.handle}`)}`,
            priceCurrency: cheapestPrice.currency_code?.toUpperCase(),
            price: cheapestPrice.calculated_price_number,
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", "@id": `${base}/#org`, name: SITE.name },
            // how long this price is promised: a month ahead, so a sale that ends is not advertised for ever
            priceValidUntil: priceValidUntil(),
            shippingDetails: [
              { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: delivery.insideFee, currency: "BDT" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "BD", addressRegion: "Dhaka" }, deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: SITE.delivery.insideDays[0], maxValue: SITE.delivery.insideDays[1], unitCode: "DAY" } } },
              { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: delivery.outsideFee, currency: "BDT" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "BD" }, deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: SITE.delivery.outsideDays[0], maxValue: SITE.delivery.outsideDays[1], unitCode: "DAY" } } },
            ],
            hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "BD", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: SITE.returns.returnDays, returnMethod: "https://schema.org/ReturnByMail", returnFees: "https://schema.org/ReturnFeesCustomerResponsibility" },
          },
        }
      : {}),
  }

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  }

  const sections = [
    { id: "details", label: t("Details", "বিস্তারিত") },
    ...(pageSettings.compare.on ? [{ id: "why-us", label: t("Why KeenCares", "কেন কিনকেয়ার্স") }] : []),
    { id: "reviews", label: t("Reviews", "রিভিউ"), count: reviews.summary.count },
    ...(faq.length ? [{ id: "faq", label: t("Questions", "প্রশ্ন"), count: faq.length }] : []),
    ...(videos.length ? [{ id: "videos", label: t("Videos", "ভিডিও"), count: videos.length }] : []),
  ]

  return (
    <>
      <PromiseStrip />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      {faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd) }} />}
      {/* phones: the app top bar floats over the photo — no breadcrumbs */}
      <div className="content-container hidden pt-5 small:block">
        <Breadcrumbs
          countryCode={countryCode}
          items={[
            ...(category ? [{ label: category.name, href: `/categories/${category.handle}` }] : [{ label: t("Shop", "সব পণ্য"), href: "/store" }]),
            { label: product.title, href: `/products/${product.handle}` },
          ]}
        />
      </div>

      <div className="content-container grid grid-cols-1 gap-0 pb-2 small:grid-cols-12 small:gap-14 small:py-8" data-testid="product-container">
        {/* phones: edge-to-edge photos under the floating bar */}
        <div className="-mx-4 self-start xsmall:-mx-6 small:sticky small:top-[160px] small:col-span-6 small:mx-0">
          <MediaGallery images={images} videos={videos} tint="rgb(var(--kc-photo))" badge={display.discount_pill && pct > 0 ? t(`${pct}% Off`, `${pct}% ছাড়`) : null} mark={display.photo_mark} title={product.title} />
        </div>

        {/* phones: a white sheet that slides up over the bottom of the gallery */}
        <div className="relative z-10 -mx-4 -mt-5 flex min-w-0 flex-col gap-y-6 rounded-t-[22px] bg-white px-4 pt-5 xsmall:-mx-6 xsmall:px-6 small:static small:col-span-6 small:mx-0 small:mt-0 small:max-w-[580px] small:rounded-none small:bg-transparent small:px-0 small:pt-0">
          {/* phones: visible breadcrumb (schema is emitted once, by the desktop one) */}
          <Breadcrumbs
            schema={false}
            trailOnly
            className="-mb-2 small:hidden"
            countryCode={countryCode}
            items={[
              ...(category ? [{ label: category.name, href: `/categories/${category.handle}` }] : [{ label: t("Shop", "সব পণ্য"), href: "/store" }]),
            ]}
          />
          <ProductInfo
            product={product}
            category={category ? { name: category.name, handle: category.handle, bg: theme.bg, fg: theme.fg } : undefined}
            rating={reviews.summary}
            sold={together.sold}
          />
          <Suspense fallback={<ProductActions disabled={true} product={product} region={region} />}>
            <ProductActionsWrapper id={product.id} region={region} packs={pageSettings.packs} />
          </Suspense>
          <PayChips providers={providers} />
          <DeliveryBox price={cheapestPrice?.calculated_price_number} online={onlinePaymentsLabel(providers, t)} />
          <BuyAccordion product={product} />
        </div>
      </div>

      <div className="bg-white small:bg-transparent">
        <div className="content-container pb-4 small:pb-10">
          <SectionNav sections={sections} />

          <section id="details" className="scroll-mt-[calc(var(--kc-head)+16px)] pt-6 small:scroll-mt-[220px] small:pt-14">
            {/* benefits first, then the facts: the reasons come before the ingredients and the warnings */}
            {highlights.length >= 2 && (
              <div className="mb-10 hidden small:block">
                <WhyChoose highlights={highlights} />
              </div>
            )}
            <ProductDetails product={product} />
          </section>

          {pageSettings.compare.on && (
            <section id="why-us" className="scroll-mt-[calc(var(--kc-head)+16px)] pt-8 small:scroll-mt-[220px] small:pt-14">
              <WhyKeenCares />
            </section>
          )}

          <section id="reviews" className="scroll-mt-[calc(var(--kc-head)+16px)] pt-8 small:scroll-mt-[220px] small:pt-14">
            <div className="small:hidden">
              <MobileReviews productId={product.id} productTitle={product.title} initial={reviews} />
            </div>
            <div className="hidden small:block">
              <h2 className="kc-shout mb-6 text-[56px] leading-none">{t("Reviews", "রিভিউ")}</h2>
              <Reviews productId={product.id} productTitle={product.title} initial={reviews} />
            </div>
          </section>

          {faq.length > 0 && (
            <section id="faq" className="scroll-mt-[calc(var(--kc-head)+16px)] pt-8 small:scroll-mt-[220px] small:pt-14">
              <ProductFaq title={product.title} faq={faq} />
            </section>
          )}

          {/* offers come after the information: a shopper reads what the product is before being shown more to buy */}
          <div className="grid gap-8 pt-10 max-small:grid-cols-[minmax(0,1fr)] small:pt-14">
            <Suspense fallback={null}>
              <BoughtTogetherServer product={product} countryCode={countryCode} />
            </Suspense>
            <Suspense fallback={null}>
              <BundleOffers productId={product.id} countryCode={countryCode} />
            </Suspense>
          </div>

          {videos.length > 0 && (
            <section id="videos" className="scroll-mt-[calc(var(--kc-head)+16px)] pt-8 small:scroll-mt-[220px] small:pt-14">
              <div className="small:hidden">
                <SectionHead title={t("Videos", "ভিডিও")} />
              </div>
              <h2 className="kc-shout mb-6 hidden text-[56px] leading-none small:block">{t("Videos", "ভিডিও")}</h2>
              <VideoReels videos={videos} poster={product.thumbnail} />
            </section>
          )}

        </div>

        <Suspense fallback={<div className="content-container py-16"><SkeletonRelatedProducts /></div>}>
          <ProductRails product={product} countryCode={countryCode} />
        </Suspense>

        <HelpBlock />

        <RecentlyViewed
          current={{ id: product.id, handle: product.handle!, title: product.title, thumbnail: product.thumbnail, price: cheapestPrice?.calculated_price }}
        />
      </div>
    </>
  )
}

export default ProductTemplate
