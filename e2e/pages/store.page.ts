import { BasePage } from "./base.page"

/** Product listings: the /store search page and category pages. */
export class StorePage extends BasePage {
  search(query: string) {
    return this.open(`/store?q=${encodeURIComponent(query)}`)
  }

  gotoCategory(handle: string) {
    return this.open(`/categories/${handle}`)
  }

  get categoryContainer() {
    return this.page.getByTestId("category-container")
  }

  get productLinks() {
    return this.page.locator('a[href*="/products/"]').locator("visible=true")
  }

  /** The "Nothing found" block of a search or filter with no result (it also offers popular products, so it is not "no product links"). */
  get emptyState() {
    return this.page.getByTestId("products-empty").locator("visible=true")
  }

  productLink(handle: string) {
    return this.visible(this.page.locator(`a[href*="/products/${handle}"]`))
  }
}
