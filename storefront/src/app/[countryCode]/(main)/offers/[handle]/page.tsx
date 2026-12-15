import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getOffer } from "@lib/data/kc"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import OfferTemplate from "@modules/offers/template"

type Props = { params: Promise<{ handle: string; countryCode: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { handle, countryCode } = await props.params
  // a failed lookup throws (an error page); only a lookup that found nothing is a 404
  const offer = await getOffer(handle)
  if (!offer) notFound()
  const title = offer.title
  const description = offer.intro || `${offer.title} at KeenCares: original products, cash on delivery all over Bangladesh.`
  const canonical = `${getBaseURL()}${publicPath(countryCode, `/offers/${offer.handle}`)}`
  return {
    title,
    description,
    alternates: { canonical },
    // a page that is not on right now is not for search results
    ...(offer.state === "live" ? {} : { robots: { index: false, follow: true } }),
    openGraph: { ...ogCommon(canonical), type: "website", title, description, images: offer.image ? [{ url: offer.image, alt: title }] : [OG_IMAGE] },
  }
}

export default async function OfferPage(props: Props) {
  const { handle, countryCode } = await props.params
  const offer = await getOffer(handle)
  if (!offer) notFound()
  return <OfferTemplate offer={offer} countryCode={countryCode} />
}
