import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { alreadySeeded, markSeeded } from "../lib/seed-marks"

/**
 * Starts the Winter section: makes the product tag `winter` and puts it on the moisturisers, creams, lotions, hair oil and
 * shampoos the shop already stocks. The home page, the /winter page and the phone app show the products with that tag,
 * so from here on the owner adds or removes a product by its tags (admin > Products > the product > Tags), not by code.
 * Runs once per database (see lib/seed-marks.ts); `FORCE=1` runs it again. A product keeps the tags it already has.
 *
 * The first three are on the owner's winter list (winter product - Sheet1.pdf); the rest are products of the same kind
 * that were already in the shop. The other names on that list are not in the catalogue yet: add them under Inventory,
 * then give them the tag.
 */
const STEP = "winter-2026-11"
const HANDLES = [
  "emami-7-oils-in-one-non-sticky-hair-oil-500ml",
  "nivea-soft-moisturizing-cream-100ml",
  "enchanteur-satin-white-perfumed-lotion-400ml",
  "nivea-extra-bright-double-moisture-body-lotion-550ml",
  "nivea-creme-150ml-x-2",
  "nivea-cocoa-butter-body-cream-200ml",
  "dove-beauty-cream-bar-moisturising-125gm",
  "dove-intense-repair-shampoo-1l",
  "johnsons-baby-lotion-200-ml",
  "johnsons-baby-lotion-baby-soft-skin-200ml",
  "johnsons-bedtime-baby-lotion-500ml",
  "johnsons-milk-rice-baby-cream-100g",
]

export default async function seedWinter({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (process.env.FORCE !== "1" && (await alreadySeeded(container, STEP))) return logger.info("Winter: already seeded, nothing to do")

  const product: any = container.resolve(Modules.PRODUCT)
  const tag = (await product.listProductTags({ value: "winter" }))[0] ?? (await product.createProductTags([{ value: "winter" }]))[0]
  const found = await product.listProducts({ handle: HANDLES }, { relations: ["tags"], take: HANDLES.length })
  let tagged = 0
  for (const p of found) {
    const ids: string[] = (p.tags || []).map((t: { id: string }) => t.id)
    if (ids.includes(tag.id)) continue
    await product.updateProducts(p.id, { tag_ids: [...ids, tag.id] })
    tagged++
  }
  await markSeeded(container, STEP)
  logger.info(`Winter: tag ready, ${tagged} products tagged, ${found.length - tagged} already had it, ${HANDLES.length - found.length} not found in this shop`)
}
