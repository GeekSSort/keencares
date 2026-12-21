import { useT } from "../../lib/lang"
import { tap } from "./types"

type Props = { tabs: { key: string; label: string }[]; category: string; choose: (key: string) => void; vertical?: boolean }

/** The category pills above the products, or (touch layout) a column of big buttons down the side. */
export function CategoryTabs({ tabs, category, choose, vertical = false }: Props) {
  const tt = useT()
  return (
    <div role="tablist" aria-label={tt("Category", "ক্যাটাগরি")} aria-orientation={vertical ? "vertical" : "horizontal"}
      className={vertical ? "flex flex-col gap-1.5" : "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={category === t.key} onClick={() => choose(t.key)}
          className={`${vertical ? "txt-compact-medium-plus min-h-14 w-full rounded-xl px-4 py-3 text-left" : "txt-compact-small-plus h-9 shrink-0 rounded-full px-4"} ${tap} ${category === t.key ? "bg-ui-contrast-bg-base text-ui-contrast-fg-primary" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover hover:text-ui-fg-base"}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
