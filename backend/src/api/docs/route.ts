import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { swaggerPage } from "../../lib/api-docs"

/** GET /docs — Swagger UI for the mobile API (public). The spec it reads is /docs/openapi.json. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.send(swaggerPage("/docs/openapi.json"))
}
