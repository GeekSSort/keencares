"use client"

import { useT } from "@lib/i18n/client"
import { WINTER_TYPES, type WinterItem, type WinterType } from "@lib/util/winter"
import Catalog from "@modules/catalog/catalog"
import { themeStyle, WINTER_THEME } from "@modules/catalog/theme"
import { CATALOG_GLYPHS, FallingGlyph } from "./glyph"

const THEME = themeStyle(WINTER_THEME)

/**
 * The winter products: the shared catalogue (`modules/catalog`) in the Winter blues, with the Winter product types as its
 * "Product Type" filter and the snow falling behind the cards. Everything else, the sidebar, sort, grid, list and the phone
 * sheets, is the shared part.
 */
export default function WinterCatalog({ items, initialType, mark }: { items: WinterItem[]; initialType?: WinterType; mark?: boolean }) {
  const t = useT()
  return (
    <Catalog listId="winter"
      items={items}
      kinds={WINTER_TYPES}
      initialTypes={initialType ? [initialType] : []}
      theme={THEME}
      testId="winter-catalog"
      mark={mark}
      backdrop={CATALOG_GLYPHS.map((g, i) => (
        <FallingGlyph key={i} g={g} i={i} />
      ))}
      text={{
        title: t("Winter Care", "শীতের যত্ন"),
        crumbHref: "/store",
        crumbHint: t("See every product", "সব পণ্য দেখুন"),
        empty: t("No winter products match these filters.", "এই ফিল্টারে কোনো শীতের পণ্য নেই।"),
        done: t("That's all {n} winter products", "এই {n}টিই শীতের পণ্য"),
      }}
    />
  )
}
