import { engineMatch } from "../engine-match"

const rows = [
  { id: "a", title: "Boots Omega 3 Fish Oil" },
  { id: "b", title: "Kirkland Minoxidil 5%" },
  { id: "c", title: "Omega Kids Syrup" },
  { id: "d", title: "Baby Lotion" },
]
const run = (q: string, ids: string[] | null) => engineMatch(rows, q, ids, (r) => r.id, (r) => r.title).map((r) => r.id)

describe("a picker's search with the search engine", () => {
  it("shows everything with no words, and the plain match while the engine is off or answering", () => {
    expect(run("  ", ["b"])).toEqual(["a", "b", "c", "d"])
    expect(run("omega", null)).toEqual(["a", "c"])
    expect(run("minoxidl", null)).toEqual([])
  })
  it("adds what the engine found, best first, then the plain matches it did not have", () => {
    expect(run("minoxidl", ["b"])).toEqual(["b"])
    expect(run("omega", ["c"])).toEqual(["c", "a"])
  })
})
