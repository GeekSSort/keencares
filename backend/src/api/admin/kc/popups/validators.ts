import { z } from "@medusajs/framework/zod"

export const POPUP_PAGES = ["all", "home", "product", "category", "blog"] as const

export const POPUP_THEMES = ["green", "lime", "ink", "white"] as const
/** How the popup is laid out; anything left out falls back to POPUP_STYLE. */
export const PopupStyle = z.object({
  picture: z.enum(["top", "side"]).optional(),
  align: z.enum(["left", "center"]).optional(),
  button: z.enum(["filled", "outline"]).optional(),
})
export const POPUP_STYLE = { picture: "top", align: "left", button: "filled" } as const

export const PopupBody = z.object({
  name: z.string().min(1),
  active: z.boolean().optional(),
  trigger: z.enum(["delay", "exit_intent", "after_order"]).optional(),
  delay_seconds: z.number().int().min(0).max(600).optional(),
  pages: z.array(z.enum(POPUP_PAGES)).nullish(),
  frequency_days: z.number().int().min(0).max(365).optional(),
  headline: z.string().min(1),
  body: z.string().nullish(),
  image: z.string().nullish(),
  code: z.string().nullish(),
  cta_label: z.string().nullish(),
  cta_url: z.string().nullish(),
  // the interface uses four colours, so only these blocks are offered (the column still allows the old names)
  theme: z.enum(POPUP_THEMES).optional(),
  style: PopupStyle.nullish(),
  starts_at: z.string().nullish(),
  ends_at: z.string().nullish(),
})
export type PopupBodyType = z.infer<typeof PopupBody>

export const PopupUpdateBody = PopupBody.partial()
export type PopupUpdateBodyType = z.infer<typeof PopupUpdateBody>

const blank = (v: string | null | undefined) => v?.trim() || null

/** Empty strings become null and dates arrive as ISO strings (or empty to clear). */
export const popupFields = (b: PopupUpdateBodyType) => ({
  ...b,
  ...(b.body !== undefined ? { body: blank(b.body) } : {}),
  ...(b.image !== undefined ? { image: blank(b.image) } : {}),
  ...(b.code !== undefined ? { code: blank(b.code)?.toUpperCase() ?? null } : {}),
  ...(b.cta_label !== undefined ? { cta_label: blank(b.cta_label) } : {}),
  ...(b.cta_url !== undefined ? { cta_url: blank(b.cta_url) } : {}),
  ...(b.starts_at !== undefined ? { starts_at: b.starts_at ? new Date(b.starts_at) : null } : {}),
  ...(b.ends_at !== undefined ? { ends_at: b.ends_at ? new Date(b.ends_at) : null } : {}),
})
