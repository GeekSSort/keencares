import { BasePage } from "./base.page"

export class NotFoundPage extends BasePage {
  get heading() {
    return this.text("Page not found")
  }

  get homeLink() {
    return this.visible(this.page.getByRole("link", { name: "Go to frontpage" }))
  }
}
