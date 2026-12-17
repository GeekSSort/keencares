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

  /** A product card's own "+ Add" button. */
  addOnCard(title: string) {
    return this.visible(this.page.getByRole("button", { name: `Add ${title} to cart` })).first()
  }

  /** Phones: the "Added · Checkout" bar that shows after an Add, and its Checkout link. */
  get addedBar() {
    return this.page.getByTestId("added-toast")
  }
  get addedBarCheckout() {
    return this.page.getByTestId("added-toast-checkout")
  }

  productLink(handle: string) {
    return this.visible(this.page.locator(`a[href*="/products/${handle}"]`))
  }
}
