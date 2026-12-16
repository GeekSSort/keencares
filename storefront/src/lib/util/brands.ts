type WithBrand = { collection?: { handle?: string | null; title?: string | null } | null }

/** Every brand among some products (a brand is Medusa's collection), the ones with the most products first, then by name. */
export function brandsOf(products: WithBrand[]): { handle: string; title: string }[] {
  const found = new Map<string, { handle: string; title: string; n: number }>()
  for (const { collection: c } of products) {
    if (!c?.handle || !c.title) continue
    const brand = found.get(c.handle) ?? { handle: c.handle, title: c.title, n: 0 }
    brand.n++
    found.set(c.handle, brand)
  }
  return Array.from(found.values())
    .sort((a, b) => b.n - a.n || a.title.localeCompare(b.title))
    .map(({ handle, title }) => ({ handle, title }))
}
