import React, { Suspense } from "react"

import { getBoughtTogether, getReviews } from "@lib/data/pdp"
import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import ProductActions from "@modules/products/components/product-actions"
import BoughtTogetherServer from "@modules/products/components/pdp/bought-together-server"
import DeliveryBox from "@modules/products/components/pdp/delivery-box"
import MediaGallery from "@modules/products/components/pdp/media-gallery"
import ProductDetails from "@modules/products/components/pdp/product-details"
import ProductRails from "@modules/products/components/pdp/product-rails"
import RecentlyViewed from "@modules/products/components/pdp/recently-viewed"
import Reviews from "@modules/products/components/pdp/reviews"
import SectionNav from "@modules/products/components/pdp/section-nav"
import { productVideos } from "@modules/products/components/pdp/video"
import VideoReels from "@modules/products/components/pdp/video-reels"
import BundleOffers from "@modules/bundles/components/bundle-offers"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"

import ProductActionsWrapper from "./product-actions-wrapper"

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

  const category = product.categories?.[0]
  const theme = themeFor(category?.handle)
  const videos = productVideos(product.metadata)
  const [reviews, together] = await Promise.all([getReviews(product.id, { limit: 5 }), getBoughtTogether(product.id)])
  const { cheapestPrice } = getProductPrice({ product })
  const mrp = Number(product.metadata?.kc_mrp) || 0
  const pct =
    cheapestPrice?.price_type === "sale"
      ? Number(cheapestPrice.percentage_diff)
      : mrp > (cheapestPrice?.calculated_price_number ?? Infinity)
        ? Math.round(((mrp - cheapestPrice!.calculated_price_number) / mrp) * 100)
        : 0

  const base = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/$/, "")
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description || undefined,
    image: images.map((i) => i.url).filter(Boolean),
    sku: product.variants?.[0]?.sku || undefined,
    brand: product.collection?.title ? { "@type": "Brand", name: product.collection.title } : undefined,
    ...(reviews.summary.count
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.summary.average, reviewCount: reviews.summary.count } }
      : {}),
    ...(cheapestPrice
      ? {
          offers: {
            "@type": "Offer",
            url: `${base}/${countryCode}/products/${product.handle}`,
            priceCurrency: cheapestPrice.currency_code?.toUpperCase(),
            price: cheapestPrice.calculated_price_number,
            availability: "https://schema.org/InStock",
          },
        }
      : {}),
  }

  const sections = [
    { id: "details", label: "Details" },
    ...(videos.length ? [{ id: "videos", label: "Videos", count: videos.length }] : []),
    { id: "reviews", label: "Reviews", count: reviews.summary.count },
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="content-container pt-5">
        <Breadcrumbs
          countryCode={countryCode}
          items={[
            ...(category ? [{ label: category.name, href: `/categories/${category.handle}` }] : [{ label: "Shop", href: "/store" }]),
            { label: product.title },
          ]}
        />
      </div>

      <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-8 small:gap-14 py-5 small:py-8" data-testid="product-container">
        <div className="small:col-span-6 small:sticky small:top-[160px] self-start">
          <MediaGallery images={images} videos={videos} tint={theme.tint} badge={pct > 0 ? `−${pct}%` : null} title={product.title} />
        </div>

        <div className="small:col-span-6 flex flex-col gap-y-6 max-w-[580px]">
          <ProductInfo
            product={product}
            category={category ? { name: category.name, handle: category.handle, bg: theme.bg, fg: theme.fg } : undefined}
            rating={reviews.summary}
            sold={together.sold}
          />
          <Suspense fallback={<ProductActions disabled={true} product={product} region={region} />}>
            <ProductActionsWrapper id={product.id} region={region} />
          </Suspense>
          <DeliveryBox price={cheapestPrice?.calculated_price_number} />
        </div>
      </div>

      <div className="content-container grid gap-8 pb-6">
        <Suspense fallback={null}>
          <BoughtTogetherServer product={product} countryCode={countryCode} />
        </Suspense>
        <Suspense fallback={null}>
          <BundleOffers productId={product.id} countryCode={countryCode} />
        </Suspense>
      </div>

      <div className="content-container pb-10">
        <SectionNav sections={sections} />

        <section id="details" className="scroll-mt-[190px] small:scroll-mt-[220px] pt-10 small:pt-14">
          <ProductDetails product={product} />
        </section>

        {videos.length > 0 && (
          <section id="videos" className="scroll-mt-[190px] small:scroll-mt-[220px] pt-14">
            <p className="text-[14px] font-black uppercase tracking-[0.14em] text-blk-green">Watch before you buy</p>
            <h2 className="kc-shout mb-6 text-[40px] small:text-[56px] leading-none">Videos</h2>
            <VideoReels videos={videos} poster={product.thumbnail} />
          </section>
        )}

        <section id="reviews" className="scroll-mt-[190px] small:scroll-mt-[220px] pt-14">
          <p className="text-[14px] font-black uppercase tracking-[0.14em] text-blk-green">What customers say</p>
          <h2 className="kc-shout mb-6 text-[40px] small:text-[56px] leading-none">Reviews</h2>
          <Reviews productId={product.id} productTitle={product.title} initial={reviews} />
        </section>
      </div>

      <Suspense fallback={<div className="content-container py-16"><SkeletonRelatedProducts /></div>}>
        <ProductRails product={product} countryCode={countryCode} />
      </Suspense>

      <RecentlyViewed
        current={{ id: product.id, handle: product.handle!, title: product.title, thumbnail: product.thumbnail, price: cheapestPrice?.calculated_price }}
      />
    </>
  )
}

export default ProductTemplate
