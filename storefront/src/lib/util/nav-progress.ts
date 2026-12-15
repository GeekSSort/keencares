/**
 * Whether a click on a link starts a page change inside the shop, so the top progress bar should run (`layout/components/nav-progress`).
 * Pure, checked by `nav-progress.check.mts`.
 *
 * Only a plain left click (or a tap) on a link to another page of the same site counts: not a new tab (`target`, a modifier key, a middle
 * click), not a download, not a link to another site, not a jump to a part of the same page (`#order`), and not the page already open.
 * Only a change of path counts: the bar ends when the path changes (`usePathname`), and a change of the query alone (a filter) could
 * not end it.
 */
export type ClickInfo = {
  href: string | null
  target: string | null
  download: boolean
  button: number
  modifier: boolean
}

export function startsNavigation(click: ClickInfo, current: { origin: string; pathname: string; search: string }): boolean {
  if (!click.href || click.download || click.modifier || click.button !== 0) return false
  if (click.target && click.target !== "_self") return false
  let to: URL
  try {
    to = new URL(click.href, current.origin + current.pathname + current.search)
  } catch {
    return false
  }
  if (to.origin !== current.origin) return false
  if (to.protocol !== "http:" && to.protocol !== "https:") return false
  // the same page (with or without a #part or another query) is not a page change the bar can follow
  return to.pathname !== current.pathname
}
