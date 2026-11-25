import { MedusaContainer } from "@medusajs/framework/types"
import { parseRedisMemory, shouldAlert } from "../lib/redis-watch"
import { TG, tellOwner } from "../lib/telegram"

let lastAlertAt: number | null = null

/** Every 30 minutes: how full Redis is. At 70% of its memory cap the owner gets one Telegram message (then at most one every 6 hours). Never throws. */
export default async function redisMemory(_container: MedusaContainer) {
  const url = process.env.REDIS_URL
  if (!url) return // local runs use in-memory fallbacks: nothing to watch
  try {
    // ioredis comes with Medusa's Redis modules; it is loaded here only so a missing install cannot stop the server from starting
    // (typed as any: under the build's Node16 module setting TypeScript sees the CommonJS default export as not constructable, which failed
    // `medusa build`; at run time it is the class, or an object that holds it as `default`, so both are handled)
    const mod: any = await import("ioredis")
    const IORedis: any = typeof mod === "function" ? mod : typeof mod.default === "function" ? mod.default : mod.default?.default
    const redis = new IORedis(url, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 5000 })
    try {
      await redis.connect()
      const mem = parseRedisMemory(await redis.info("memory"))
      if (mem && shouldAlert(mem, lastAlertAt, Date.now())) {
        lastAlertAt = Date.now()
        await tellOwner(TG.redisFull({ usedMb: Math.round(mem.used / 1048576), maxMb: Math.round(mem.max / 1048576) }))
      }
    } finally {
      redis.disconnect()
    }
  } catch (e) {
    console.log(`[redis-memory] could not read Redis: ${(e as Error).message}`)
  }
}

export const config = { name: "kc-redis-memory", schedule: "*/30 * * * *" }
