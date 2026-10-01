import LocalizedClientLink from "@modules/common/components/localized-client-link"

export type Crumb = { label: string; href?: string }

/** Home › Category › Product, with schema.org BreadcrumbList for Google. */
export default function Breadcrumbs({ items, countryCode, className = "" }: { items: Crumb[]; countryCode: string; className?: string }) {
  const all: Crumb[] = [{ label: "Home", href: "/" }, ...items]
  const base = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/$/, "")
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      ...(c.href ? { item: `${base}/${countryCode}${c.href === "/" ? "" : c.href}` } : {}),
    })),
  }
  return (
    <nav aria-label="Breadcrumb" className={`text-[13px] font-semibold text-blk-ink/60 ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1.5 min-w-0">
            {i > 0 && <span aria-hidden className="text-blk-ink/30">/</span>}
            {c.href && i < all.length - 1 ? (
              <LocalizedClientLink href={c.href} className="hover:text-blk-green hover:underline underline-offset-4 transition-colors">
                {c.label}
              </LocalizedClientLink>
            ) : (
              <span aria-current="page" className="truncate max-w-[220px] text-blk-ink">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </nav>
  )
}
