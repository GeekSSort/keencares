import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { kc } from "../lib/kc-service"
import { alreadySeeded, markSeeded } from "../lib/seed-marks"
import { SLOT_PICTURES } from "./data/slot-banners"

/**
 * Placeholder banners for the home page's other layouts, so the sections the shop was built with (a thin strip, Deals, Top brands,
 * Limited time offers, Shop by concern) show up instead of staying empty. The owner replaces the pictures and links in admin > Banners.
 * Each picture is uploaded the way an admin upload is. Runs once per database (see lib/seed-marks.ts); `FORCE=1` runs it again.
 */
const STEP = "banner-slots-2026-11"

// [picture, placement, title, link]; rank is the order inside a placement
const BANNERS: [string, string, string, string][] = [
  ["strip-original", "strip", "100% original imported products, cash on delivery", "/store"],
  ["deals-winter", "deals", "Winter care", "/winter"],
  ["deals-bundles", "deals", "Bundles: buy together, pay less", "/bundles"],
  ["deals-supplements", "deals", "Supplements", "/categories/supplements"],
  ["deals-beauty", "deals", "Beauty and skin care", "/categories/beauty"],
  ["brands-supp", "brands", "Nature's Bounty and NOW Foods supplements", "/categories/supplements"],
  ["brands-beauty", "brands", "Nivea, Dove and Olay beauty and personal care", "/categories/beauty"],
  ["brands-baby", "brands", "Johnson's baby care", "/categories/baby-mom"],
  ["offers-health", "offers", "Health care", "/categories/health-care"],
  ["offers-baby", "offers", "Baby and mom care", "/categories/baby-mom"],
  ["offers-nutrition", "offers", "Nutrition", "/categories/nutrition"],
  ["offers-all", "offers", "All products", "/store"],
  ["concern-hair", "concerns", "Hair care", "/store?q=hair"],
  ["concern-skin", "concerns", "Skin care", "/categories/beauty"],
  ["concern-immunity", "concerns", "Immunity", "/store?q=vitamin"],
  ["concern-baby", "concerns", "Baby care", "/categories/baby-mom"],
  ["concern-bones", "concerns", "Bones and joints", "/store?q=calcium"],
  ["concern-dry", "concerns", "Dry winter skin", "/winter"],
]

export default async function seedBannerSlots({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (process.env.FORCE !== "1" && (await alreadySeeded(container, STEP))) return logger.info("Banner slots: already seeded, nothing to do")

  const rank: Record<string, number> = {}
  for (const [pic, placement, title, link] of BANNERS) {
    const { result } = await uploadFilesWorkflow(container).run({
      input: { files: [{ filename: `${pic}.png`, mimeType: "image/png", content: SLOT_PICTURES[pic], access: "public" as const }] },
    })
    await kc(container).createBanners({ title, image: (result[0] as any).url, link, placement, active: true, rank: rank[placement] = (rank[placement] ?? -1) + 1 } as any)
  }
  await markSeeded(container, STEP)
  logger.info(`Banner slots: ${BANNERS.length} placeholder banners added (replace them in admin > Banners)`)
}
