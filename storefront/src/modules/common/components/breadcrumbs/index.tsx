import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getBaseURL } from "@lib/util/env"
import { getT } from "@lib/i18n/server"
import { publicPath } from "@lib/util/country-path"
import { jsonLd } from "@lib/util/json-ld"

export type Crumb = { label: string; href?: string }

/** Home › Category › Product, with schema.org BreadcrumbList for Google. */
/** `trailOnly`: every crumb is a link and none is marked as the current page (the page shows its own title just below). */
export default async function Breadcrumbs({ items, countryCode, className = "", schema = true, trailOnly = false }: { items: Crumb[]; countryCode: string; className?: string; schema?: boolean; trailOnly?: boolean }) {
  const t = await getT()
  const all: Crumb[] = [{ label: t("Home", "হোম"), href: "/" }, ...items]
  const base = getBaseURL().replace(/\/$/, "")
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      ...(c.href ? { item: `${base}${publicPath(countryCode, c.href === "/" ? "" : c.href).replace(/^\/$/, "")}` } : {}),
    })),
  }
  return (
    <nav aria-label={t("Breadcrumb", "আপনি এখানে")} className={`text-[14px] font-semibold text-blk-ink/70 ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5 max-small:justify-center">
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1.5 min-w-0">
            {i > 0 && <span aria-hidden className="text-blk-ink/70">/</span>}
            {c.href && (trailOnly || i < all.length - 1) ? (
              <LocalizedClientLink href={c.href} className="kc-hit max-small:inline-flex max-small:min-h-11 max-small:items-center hover:text-blk-leaf hover:underline underline-offset-4 transition-colors">
                {c.label}
              </LocalizedClientLink>
            ) : (
              <span aria-current="page" className="truncate max-w-[220px] text-blk-ink">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
      {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    </nav>
  )
}
