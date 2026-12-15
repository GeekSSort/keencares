import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

// POST /store/kc/ad-pages/:handle/visit: the page was opened (sent once per visit by the page). Our own table, so one SQL statement adds 1
// without reading first. Never fails the page: always 204.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const pg = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    await pg.raw(`update kc_ad_page set visits = visits + 1 where handle = ? and active = true and deleted_at is null`, [req.params.handle])
  } catch {
    // a lost count is not worth an error
  }
  res.status(204).send()
}
