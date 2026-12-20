import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { byEngine, engineSearch, mergeIds, searchBody, syncIndex } from "../search-engine"

afterEach(() => delete process.env.ELASTICSEARCH_URL)

/** a stand-in Elasticsearch that answers every request with `status` and `body` */
const fake = async (status: number, body: unknown) => {
  const server = createServer((_req, res) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body)))
  await new Promise<void>((r) => server.listen(0, r))
  process.env.ELASTICSEARCH_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  return () => new Promise((r) => server.close(r))
}

test("every word has to be found, and punctuation alone is not a word", () => {
  expect(searchBody("vitamine  c -", 10)!.query.bool.must).toHaveLength(2)
  expect(searchBody(" - ? ", 10)).toBeNull()
})

test("a misspelt first letter is forgiven (codomo finds Kodomo)", () => {
  const fuzzy = (searchBody("codomo", 10)!.query.bool.must[0].bool.should[1] as { multi_match: { prefix_length: number } }).multi_match
  expect(fuzzy.prefix_length).toBe(0)
})

test("the engine's matches come first, then what SQL adds, each once", () => {
  expect(mergeIds(["b", "a"], ["a", "c", "d"], 3)).toEqual(["b", "a", "c"])
})

test("switched off: nothing is asked and nothing is built", async () => {
  expect(await engineSearch("vitamin")).toBeNull()
  expect(await syncIndex({ raw: () => Promise.reject(new Error("must not read")) })).toBeNull()
})

test("its matches are used, best first", async () => {
  const close = await fake(200, { hits: { hits: [{ _id: "prod_2" }, { _id: "prod_1" }] } })
  expect(await engineSearch("vitamin")).toEqual(["prod_2", "prod_1"])
  await close()
})

test("an error answer or nobody listening means: search with SQL", async () => {
  const log = jest.spyOn(console, "log").mockImplementation(() => {})
  const close = await fake(503, {})
  expect(await engineSearch("vitamin")).toBeNull()
  await close()
  expect(await engineSearch("vitamin")).toBeNull()
  log.mockRestore()
})

test("the admin's searches: the engine's order first, then what SQL found that it did not, nothing dropped", () => {
  const rows = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }]
  const ids = (r: { id: string }[]) => r.map((x) => x.id)
  expect(ids(byEngine(rows, ["c", "zz", "a"], (r) => r.id))).toEqual(["c", "a", "b", "d"])
  expect(ids(byEngine(rows, null, (r) => r.id))).toEqual(["a", "b", "c", "d"])
  expect(ids(byEngine(rows, [], (r) => r.id))).toEqual(["a", "b", "c", "d"])
})
