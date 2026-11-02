import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { kc } from "../lib/kc-service"
import { alreadySeeded, markSeeded } from "../lib/seed-marks"
import { POSTERS } from "./data/posters"

/**
 * Three placeholder posters on the home page, right after the hero (the "after_hero" slot), so the shop has something
 * there until the real campaign pictures are ready. The owner replaces them in admin > Banners (change the picture, or
 * delete the banner and add a new one). Each picture is uploaded the way an admin upload is, so it is served from the
 * API address and works on the website, in the app and through the image resizer.
 * Runs once per database (see lib/seed-marks.ts), so a banner the owner deletes later is not put back. `FORCE=1` runs it again.
 */
const STEP = "posters-2026-11"

const BANNERS: { name: string; title: string; link: string; rank: number }[] = [
  { name: "original", title: "Original imported healthcare and beauty, delivered all over Bangladesh", link: "/store", rank: 0 },
  { name: "supplements", title: "Supplements: vitamins, minerals and daily health essentials", link: "/categories/supplements", rank: 1 },
  { name: "beauty", title: "Beauty and skin care: original imported skin and hair care", link: "/categories/beauty", rank: 2 },
]

export default async function seedPosters({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (process.env.FORCE !== "1" && (await alreadySeeded(container, STEP))) return logger.info("Posters: already seeded, nothing to do")

  let added = 0
  for (const b of BANNERS) {
    const poster = POSTERS.find((p) => p.name === b.name)
    if (!poster) continue
    const { result } = await uploadFilesWorkflow(container).run({
      input: {
        files: [
          { filename: `poster-${b.name}-website.png`, mimeType: "image/png", content: poster.website, access: "public" as const },
          { filename: `poster-${b.name}-phone.png`, mimeType: "image/png", content: poster.phone, access: "public" as const },
        ],
      },
    })
    await kc(container).createBanners({
      title: b.title,
      image: (result[0] as any).url,
      image_mobile: (result[1] as any).url,
      link: b.link,
      placement: "after_hero",
      active: true,
      rank: b.rank,
    } as any)
    added++
  }
  await markSeeded(container, STEP)
  logger.info(`Posters: ${added} placeholder banners added after the hero (replace them in admin > Banners)`)
}
