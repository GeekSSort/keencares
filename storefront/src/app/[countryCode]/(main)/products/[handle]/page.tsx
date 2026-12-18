import { Metadata } from "next"
import { timed } from "@lib/util/timing"
import { notFound } from "next/navigation"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getBaseURL } from "@lib/util/env"
import ProductTemplate from "@modules/products/templates"
import { HttpTypes } from "@medusajs/types"
import { publicPath } from "@lib/util/country-path"
import { OG_IMAGE, UTILITY_PRODUCT_HANDLES, cleanSnippet, ogCommon, productTitle } from "@lib/util/seo"
import { shareImage } from "@lib/util/share-image"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<{ v_id?: string }>
}

/** ~155-char description: drops pasted "Keywords Included:" SEO spam, then appends the COD hook if it fits. */
function metaDescription(title: string, raw?: string | null) {
  const clean = cleanSnippet(raw)
  if (!clean) return `${title} - original, imported. Cash on delivery in Bangladesh.`
  return clean.length > 155 ? clean.slice(0, 152).replace(/\s+\S*$/, "") + "…" : clean
}

function getImagesForVariant(
  product: HttpTypes.StoreProduct,
  selectedVariantId?: string
) {
  if (!selectedVariantId || !product.variants) {
    return product.images
  }

  const variant = product.variants!.find((v) => v.id === selectedVariantId)
  if (!variant || !variant.images?.length) {
    return product.images
  }

  const imageIdsMap = new Map(variant.images.map((i) => [i.id, true]))
  return product.images!.filter((i) => imageIdsMap.has(i.id))
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!product) {
    notFound()
  }

  const description = metaDescription(product.title, product.description)
  const picture = product.thumbnail ? shareImage(product.thumbnail, product.title) : OG_IMAGE
  const canonical = `${getBaseURL()}${publicPath(params.countryCode, `/products/${handle}`)}`

  return {
    title: productTitle(product.title),
    description,
    ...(UTILITY_PRODUCT_HANDLES.includes(product.handle) ? { robots: { index: false, follow: false } } : {}),
    alternates: { canonical },
    openGraph: {
      ...ogCommon(canonical),
      type: "website",
      title: product.title,
      description,
      images: [picture],
    },
    // without this a shared product shows the shop picture on X / Telegram instead of the product
    twitter: { card: "summary_large_image", title: product.title, description, images: [picture.url] },
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  const searchParams = await props.searchParams

  const selectedVariantId = searchParams.v_id

  if (!region) {
    notFound()
  }

  const pricedProduct = await timed("product page product", listProducts({
    countryCode: params.countryCode,
    queryParams: { handle: params.handle },
  }).then(({ response }) => response.products[0]))

  if (!pricedProduct) {
    notFound()
  }

  const images = getImagesForVariant(pricedProduct, selectedVariantId)

  return (
    <ProductTemplate
      product={pricedProduct}
      region={region}
      countryCode={params.countryCode}
      images={images ?? []}
    />
  )
}
