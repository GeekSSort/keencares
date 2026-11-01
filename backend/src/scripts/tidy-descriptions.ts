import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { tidyDescription } from "../lib/description-tidy"

/**
 * Tidies every product description and moves what is already written into the product page's sections
 * (highlights, how to use, ingredients, warnings, who can use, questions). See lib/description-tidy.ts for exactly what it does.
 * A DRY RUN unless you say APPLY=1: it prints what it would change and writes nothing.
 *
 *   yarn tidy-descriptions              # report only
 *   APPLY=1 yarn tidy-descriptions      # write
 *
 * Fields the owner has already filled are never overwritten. Keep a dump of the database before the real run.
 */
export default async function tidyDescriptions({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const products = container.resolve(Modules.PRODUCT)
  const apply = process.env.APPLY === "1"

  const { data } = await query.graph({ entity: "product", fields: ["id", "handle", "title", "description", "metadata"], pagination: { take: 5000 } })
  const n = { seen: 0, changed: 0, highlights: 0, how: 0, ingredients: 0, warnings: 0, who: 0, faq: 0, written: 0 }
  for (const p of data as any[]) {
    n.seen++
    const text = String(p.description || "")
    if (text.trim().length < 40) continue
    const m = (p.metadata || {}) as Record<string, any>
    const t = tidyDescription(text, { highlights: m.kc_highlights, how: m.kc_how_to_use, ingredients: m.kc_ingredients, warnings: m.kc_warnings, who: m.kc_who })

    const meta: Record<string, unknown> = {}
    if (t.highlights.length) meta.kc_highlights = t.highlights.join("\n")
    if (t.how) meta.kc_how_to_use = t.how
    if (t.ingredients) meta.kc_ingredients = t.ingredients
    if (t.warnings) meta.kc_warnings = t.warnings
    if (t.who) meta.kc_who = t.who
    if (t.faq.length) {
      const have: { q: string; a: string }[] = Array.isArray(m.kc_faq) ? m.kc_faq : []
      const fresh = t.faq.filter((x) => !have.some((h) => h.q.trim().toLowerCase() === x.q.trim().toLowerCase()))
      if (fresh.length) meta.kc_faq = [...have, ...fresh].slice(0, 10)
    }
    const descriptionChanged = t.description !== text.trim()
    if (!descriptionChanged && !Object.keys(meta).length) continue

    n.changed++
    for (const k of ["highlights", "how", "ingredients", "warnings", "who"] as const) if (meta[k === "highlights" ? "kc_highlights" : k === "how" ? "kc_how_to_use" : `kc_${k}`]) n[k]++
    if (meta.kc_faq) n.faq++
    if (apply) {
      await products.updateProducts(p.id, { ...(descriptionChanged ? { description: t.description } : {}), ...(Object.keys(meta).length ? { metadata: { ...m, ...meta } } : {}) } as any)
      n.written++
    }
  }
  logger.info(`${apply ? "APPLIED" : "DRY RUN (nothing written; APPLY=1 writes)"}: ${JSON.stringify(n)}`)
}
