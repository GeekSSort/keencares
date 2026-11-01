import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { specFor } from "../../../lib/api-docs"
import spec from "../spec"

/** GET /docs/openapi.json — the mobile API as an OpenAPI file (public): import it into Postman or Insomnia. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json(specFor(spec))
}
