import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProductCategory, DetailWidgetProps } from "@medusajs/framework/types"
import CategoryPictures from "../components/category-pictures"

/** Medusa's own category page: the same two pictures as the Categories page offers. */
const CategoryImage = ({ data }: DetailWidgetProps<AdminProductCategory>) => <CategoryPictures category={data} />

export const config = defineWidgetConfig({ zone: "product_category.details.after" })
export default CategoryImage
