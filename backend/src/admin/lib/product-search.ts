import { useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { sdk } from "./sdk"
import { engineMatch } from "./engine-match"

/** The search engine's matches for what is typed in a picker's search box (a moment after typing stops); null when it is off. */
export function useEngineIds(q: string): string[] | null {
  const [word, setWord] = useState(q.trim())
  useEffect(() => { const later = setTimeout(() => setWord(q.trim()), 250); return () => clearTimeout(later) }, [q])
  const { data } = useQuery({
    queryKey: ["kc-product-search", word],
    enabled: word.length >= 2,
    staleTime: 30_000,
    queryFn: () => sdk.client.fetch<{ ids: string[] | null }>("/admin/kc/product-search", { query: { q: word } }).then((r) => r.ids, () => null),
  })
  return word.length >= 2 && word === q.trim() ? data ?? null : null
}

/** A loaded product list narrowed by the search box, with the engine's help (see engineMatch). */
export function useProductMatch<T extends { id: string; title: string }>(rows: T[], q: string): T[] {
  const ids = useEngineIds(q)
  return engineMatch(rows, q, ids, (r) => r.id, (r) => r.title)
}
