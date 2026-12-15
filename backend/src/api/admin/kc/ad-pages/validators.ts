import { z } from "@medusajs/framework/zod"
import { cleanBlocks, cleanGallery, cleanPacks, cleanPoints, cleanSections, cleanTestimonials } from "../../../../lib/ad-pages"

const Fields = z.object({
  title: z.string().trim().min(1).max(120),
  // the end of the address; made from the title when not given (lib/ad-pages.ts)
  handle: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and dashes").max(60).optional(),
  subline: z.string().max(300).nullish(),
  product_id: z.string().min(1),
  variant_id: z.string().nullish(),
  image: z.string().nullish(),
  video_url: z.string().trim().max(500).regex(/^(https?:\/\/\S+)?$/, "Paste the whole link, starting with https://").nullish(),
  points: z.array(z.string()).max(20).optional(),
  packs: z.array(z.object({ qty: z.number(), price: z.number().nullish(), label: z.string().nullish() })).max(10).optional(),
  sections: z.array(z.string()).max(10).optional(),
  // pictures are { src, w, h }; the lists are cleaned by lib/ad-pages.ts (a bad entry is dropped, not refused)
  gallery: z.array(z.any()).max(12).optional(),
  blocks: z.array(z.any()).max(8).optional(),
  testimonials: z.array(z.any()).max(20).optional(),
  lang: z.enum(["bn", "en"]).optional(),
  active: z.boolean().optional(),
})
export const AdPageBody = Fields
export type AdPageBodyType = z.infer<typeof AdPageBody>
export const AdPageUpdateBody = Fields.partial()
export type AdPageUpdateBodyType = z.infer<typeof AdPageUpdateBody>

/** Empty texts are stored as null; the lists are cleaned by the rules in lib/ad-pages.ts. */
export const adPageFields = (b: AdPageUpdateBodyType) => {
  const { handle: _h, ...rest } = b
  return {
    ...rest,
    ...(b.subline !== undefined ? { subline: b.subline?.trim() || null } : {}),
    ...(b.variant_id !== undefined ? { variant_id: b.variant_id || null } : {}),
    ...(b.image !== undefined ? { image: b.image || null } : {}),
    ...(b.video_url !== undefined ? { video_url: b.video_url || null } : {}),
    ...(b.points !== undefined ? { points: cleanPoints(b.points) } : {}),
    ...(b.packs !== undefined ? { packs: cleanPacks(b.packs) } : {}),
    ...(b.sections !== undefined ? { sections: cleanSections(b.sections) } : {}),
    ...(b.gallery !== undefined ? { gallery: cleanGallery(b.gallery) } : {}),
    ...(b.blocks !== undefined ? { blocks: cleanBlocks(b.blocks) } : {}),
    ...(b.testimonials !== undefined ? { testimonials: cleanTestimonials(b.testimonials) } : {}),
  }
}

export const AdLeadBody = z.object({
  status: z.enum(["open", "called", "dropped"]).optional(),
  note: z.string().max(300).nullish(),
})
export type AdLeadBodyType = z.infer<typeof AdLeadBody>
