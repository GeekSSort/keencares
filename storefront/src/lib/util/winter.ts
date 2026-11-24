// The winter page's own part of the catalogue (Figma "KeenCares — Winter Care"): what kind of product each one is, worked out from
// its name. The filtering, sorting and counting are the shared ones in `catalog.ts`, re-exported here under the winter names.
import { counts as countKinds, type CatalogFilter, type CatalogItem, type CatalogSort } from "./catalog.ts"
export { activeCount, matches, NO_FILTER, priceCeiling, sortItems } from "./catalog.ts"

export type WinterType = "body-lotions" | "creams" | "baby" | "hair" | "bath"

/** The product types in the order the filters show them, with the hero's own wording for the same groups. */
export const WINTER_TYPES: { key: WinterType; en: string; bn: string; heroEn: string; heroBn: string }[] = [
  { key: "body-lotions", en: "Body Lotions", bn: "বডি লোশন", heroEn: "Body Lotions", heroBn: "বডি লোশন" },
  { key: "creams", en: "Moisturising Creams", bn: "ময়েশ্চারাইজিং ক্রিম", heroEn: "Face & Body Creams", heroBn: "ফেস ও বডি ক্রিম" },
  { key: "baby", en: "Baby Care", bn: "বেবি কেয়ার", heroEn: "Baby Winter Care", heroBn: "বেবি শীতের যত্ন" },
  { key: "hair", en: "Hair Care", bn: "হেয়ার কেয়ার", heroEn: "Hair Care", heroBn: "হেয়ার কেয়ার" },
  { key: "bath", en: "Bath & Soap", bn: "বাথ ও সাবান", heroEn: "Bath & Soap", heroBn: "বাথ ও সাবান" },
]

export const isWinterType = (v: string | undefined | null): v is WinterType => WINTER_TYPES.some((t) => t.key === v)

/**
 * The groups a product belongs to, from its name. A product can be in more than one (a baby lotion is a lotion and baby care);
 * a soap is only a soap, even when its name says "cream" ("Dove Beauty Cream Bar").
 */
export function typesOf(title: string): WinterType[] {
  const t = title.toLowerCase()
  const out: WinterType[] = []
  const bath = /\bsoap\b|beauty bar|cream bar|body wash|shower|\bbath\b/.test(t)
  if (bath) out.push("bath")
  if (/\blotion\b/.test(t)) out.push("body-lotions")
  if (!bath && /cr[eè]me|cream|butter|\bbalm\b/.test(t)) out.push("creams")
  if (/\bbaby\b|johnson'?s|\bkids?\b|infant/.test(t)) out.push("baby")
  // hair products, not a supplement "for hair, skin and nails"
  if (/shampoo|conditioner|\bhair (oil|care|serum|mask|spray|lotion|cream|pack)\b|oils? in one/.test(t)) out.push("hair")
  return out
}

export type WinterItem = CatalogItem
export type WinterSort = CatalogSort
export type WinterFilter = CatalogFilter

/** how many products each type and each brand has, for the numbers beside the filters */
export const counts = (items: WinterItem[]) => countKinds(items, WINTER_TYPES)
