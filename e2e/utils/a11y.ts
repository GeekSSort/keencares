import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"

export type Violation = { id: string; impact: string; help: string; nodes: number; sample: string }

/**
 * Runs axe-core against the page (WCAG 2.0/2.1 A + AA rules) and returns serious/critical findings.
 * `ignore` lists rule ids tracked as open bugs, so a known problem does not hide new ones.
 */
export async function seriousViolations(page: Page, ignore: string[] = []): Promise<Violation[]> {
  // Entrance animations and the theme switch fade text in; scanning mid-fade reports contrast failures that settle a moment later.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))),
      new Promise((done) => setTimeout(done, 4000)),
    ])
  )
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).disableRules(ignore).analyze()
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, impact: v.impact!, help: v.help, nodes: v.nodes.length, sample: v.nodes[0]?.html.slice(0, 160) ?? "" }))
}
