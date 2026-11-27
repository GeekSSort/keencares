import fs from "node:fs"
import path from "node:path"

/**
 * `medusa build` leaves out any folder with one of these names, wherever it is. `medusa develop` does not, so a route in
 * such a folder works on a laptop and is a 404 on every server: "Save and test" on Courier settings (api/admin/kc/couriers/test)
 * and the Meta ads check (api/admin/kc/meta/test) were never in a built shop.
 */
const SKIPPED_BY_BUILD = ["test", "unit-tests", "integration-tests"]
const SRC = path.resolve(__dirname, "../..")

const folders = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? [path.join(d, e.name), ...folders(path.join(d, e.name))] : []))

it("has no folder the production build would leave out", () => {
  expect(folders(SRC).filter((f) => SKIPPED_BY_BUILD.includes(path.basename(f))).map((f) => path.relative(SRC, f))).toEqual([])
})
