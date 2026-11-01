import { allowIndexing, getBaseURL } from "@lib/util/env"


export function GET() {
  if (!allowIndexing()) return new Response("Not found", { status: 404 })
  const b = getBaseURL()
  const body = `# KeenCares

> Bangladesh online store for original, imported healthcare products, supplements, beauty and baby care. Cash on delivery across Bangladesh, plus bKash and card payments. Prices in BDT (৳).

## Shop
- [Home](${b}/): best sellers, categories and bundles
- [All products](${b}/store): search and browse the full catalogue
- [Bundles & offers](${b}/bundles)

## Policies & help
- [Delivery](${b}/delivery): inside and outside Dhaka fees and times
- [Returns & refunds](${b}/returns)
- [FAQ](${b}/faq)
- [About us](${b}/about)
- [Contact](${b}/contact)

## Machine-readable
- [Sitemap](${b}/sitemap.xml)
- Product pages carry schema.org Product, Offer, BreadcrumbList and (when real reviews exist) AggregateRating JSON-LD.
`
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } })
}
