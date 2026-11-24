import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { alreadySeeded, markSeeded } from "../lib/seed-marks"
import { HERO_BABY_MOM } from "./data/hero-pictures"

/**
 * The picture keencares.com shows today in the Baby & Mom Care slide of the big home banner, put in as a placeholder so the new
 * site's banner looks the same until the owner uploads their own (category page > "Picture in the big banner"). It is uploaded like
 * an admin upload, so it is served from the API address and goes through the image resizer. A category that already has a picture is
 * left alone. Runs once per database (see lib/seed-marks.ts), so a picture the owner removes later is not put back. `FORCE=1` runs it again.
 */
const STEP = "hero-pictures-2026-11"

export default async function seedHeroPictures({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (process.env.FORCE !== "1" && (await alreadySeeded(container, STEP))) return logger.info("Hero pictures: already seeded, nothing to do")

  const products = container.resolve(Modules.PRODUCT)
  const [category] = await products.listProductCategories({ handle: ["baby-mom"] }, { select: ["id", "metadata"] })
  if (!category) return logger.info("Hero pictures: no baby-mom category on this shop, nothing to do (not marked, will try again)")
  if (typeof category.metadata?.kc_hero_image === "string" && category.metadata.kc_hero_image) {
    await markSeeded(container, STEP)
    return logger.info("Hero pictures: Baby & Mom Care already has a picture, left alone")
  }

  const { result } = await uploadFilesWorkflow(container).run({
    input: { files: [{ filename: "hero-baby-mom.png", mimeType: "image/png", content: HERO_BABY_MOM, access: "public" as const }] },
  })
  await products.updateProductCategories(category.id, { metadata: { ...(category.metadata || {}), kc_hero_image: (result[0] as any).url } })
  await markSeeded(container, STEP)
  logger.info("Hero pictures: Baby & Mom Care slide picture added (replace it on the category page)")
}
