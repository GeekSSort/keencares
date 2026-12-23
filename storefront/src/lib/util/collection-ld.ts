/** One product named in a list's markup. */
export type LdItem = { handle: string; title: string }

/**
 * Structured data for a page that is a list of products (a brand, the winter page): a CollectionPage naming the first `max` products
 * as an ItemList, and the breadcrumb trail. `url` turns a path such as "/products/x" into the public address (so the country prefix
 * rule stays in one place: publicPath). `total` is how many products the page holds, which can be more than the ones named.
 * `crumbs` may be empty for a page whose own header already writes its breadcrumb markup (then none is added: two would be a duplicate).
 */
export function collectionLd(o: {
  name: string
  description?: string | null
  pageUrl: string
  url: (path: string) => string
  items: LdItem[]
  total?: number
  crumbs: { name: string; url: string }[]
  max?: number
}) {
  const named = o.items.slice(0, o.max ?? 24)
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: o.name,
        url: o.pageUrl,
        ...(o.description ? { description: o.description } : {}),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: o.total ?? o.items.length,
          itemListElement: named.map((i, n) => ({ "@type": "ListItem", position: n + 1, url: o.url(`/products/${i.handle}`), name: i.title })),
        },
      },
      ...(o.crumbs.length
        ? [
            {
              "@type": "BreadcrumbList",
              itemListElement: o.crumbs.map((c, n) => ({ "@type": "ListItem", position: n + 1, name: c.name, item: c.url })),
            },
          ]
        : []),
    ],
  }
}
