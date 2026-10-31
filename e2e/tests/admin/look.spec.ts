import { test, expect } from "../../fixtures"

/**
 * Upgrade check for the admin's colours. The tinted cards, banners and pills use Medusa's colour names
 * (bg-ui-tag-*, text-ui-tag-*). If a Medusa release renames one, the class stops matching and the element
 * loses its colour without any error. This opens two pages and fails if a card or the banner has none.
 */
test.describe("Admin colours @upgrade", () => {
  for (const [path, heading] of [["/reminders", "Reminders"], ["/stock", "Inventory"]] as const) {
    test(`${heading}: the banner and every stat card are coloured`, async ({ adminShell, page }) => {
      await adminShell.open(path, heading)
      await expect(page.getByRole("tab").first()).toBeVisible({ timeout: 45_000 })
      const transparent = "rgba(0, 0, 0, 0)"
      const cards = await page.getByRole("tab").evaluateAll((els) => els.map((e) => ({ name: (e.textContent || "").trim().slice(0, 24), bg: getComputedStyle(e).backgroundColor })))
      expect(cards.length).toBeGreaterThanOrEqual(3)
      expect(cards.filter((c) => c.bg === transparent), `cards with no background: ${JSON.stringify(cards)}`).toEqual([])
      // the banner is a gradient, so the colour sits in background-image
      const banner = await page.locator("h1.kc-page-title").first().evaluate((h) => getComputedStyle(h.closest(".kc-head") as Element).backgroundImage)
      expect(banner).toContain("gradient")
    })
  }
})
