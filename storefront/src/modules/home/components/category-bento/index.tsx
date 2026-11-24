import { getT } from "@lib/i18n/server"
import { cardTone } from "@lib/util/category-theme"
import SectionHeading from "@modules/common/components/section-heading"
import CategoryCard from "./category-card"

export type BentoCategory = { name: string; handle: string; count: number; images: string[]; /** the picture the owner set on the category (admin), shown instead of product photos */ image?: string }

/**
 * "Shop by category" on wide screens: a headline over a three-column grid of soft pastel cards (236px tall, 16px apart, as on the live site) (pink, lavender, cream, mint, blue,
 * going round). Phones have their own category rows, so this section is hidden below 1024px.
 */
export default async function CategoryBento({ categories }: { categories: BentoCategory[] }) {
  if (!categories.length) return null
  const tr = await getT()

  return (
    <section className="py-7 max-small:hidden small:py-10">
      <div className="content-wide">
        <SectionHeading>{tr("Shop by category", "ক্যাটাগরি দেখে কিনুন")}</SectionHeading>
        <ul className="mt-6 grid grid-cols-3 gap-4 [grid-auto-rows:236px]">
          {categories.map((c, i) => (
            <li key={c.handle}>
              <CategoryCard
                href={`/categories/${c.handle}`}
                name={c.name}
                countLabel={c.count > 0 ? tr(`${c.count} products`, `${c.count}টি পণ্য`) : tr("No products yet", "এখনও কোনো পণ্য নেই")}
                images={c.images}
                image={c.image}
                tone={cardTone(i)}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
