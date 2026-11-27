import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { runHealth } from "../../../lib/health"

/**
 * GET /health/deep — 200 only when Postgres and (when the shop uses it) Redis answer, else 503 with which one did not. Public and cheap:
 * it says up or down, nothing else. The plain `/health` stays as it is (the container check must not restart the shop over a database blip).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const checks: Record<string, () => Promise<unknown>> = {
    database: async () => req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION).raw("select 1"),
  }
  const url = process.env.REDIS_URL
  if (url) {
    checks.redis = async () => {
      // ioredis comes with Medusa's Redis modules (see jobs/redis-memory.ts for why it is loaded like this)
      const mod: any = await import("ioredis")
      const IORedis: any = typeof mod === "function" ? mod : typeof mod.default === "function" ? mod.default : mod.default?.default
      const redis = new IORedis(url, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 2000 })
      try {
        await redis.connect()
        await redis.ping()
      } finally {
        redis.disconnect()
      }
    }
  }
  const health = await runHealth(checks)
  res.setHeader("cache-control", "no-store")
  res.status(health.ok ? 200 : 503).json({ ok: health.ok, ...health.checks })
}
