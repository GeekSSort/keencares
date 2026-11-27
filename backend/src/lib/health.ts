/**
 * A health answer that has asked the things the shop cannot work without. Medusa's own `/health` only says the process is running, so with
 * Postgres or Redis dead everything (the container check, the uptime watcher, the counter PC's "am I online" tick) stayed green. Each check runs
 * at the same time with its own time limit, so a hung dependency cannot hang the answer.
 */
export type HealthResult = { ok: boolean; checks: Record<string, "ok" | "down" | "slow"> }

export async function runHealth(checks: Record<string, () => Promise<unknown>>, limitMs = 3_000): Promise<HealthResult> {
  const names = Object.keys(checks)
  const out = await Promise.all(
    names.map(async (name): Promise<"ok" | "down" | "slow"> => {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const slow = new Promise<"slow">((r) => { timer = setTimeout(() => r("slow"), limitMs) })
        const done = checks[name]().then(() => "ok" as const)
        return await Promise.race([done, slow])
      } catch {
        return "down"
      } finally {
        if (timer) clearTimeout(timer)
      }
    })
  )
  const result: HealthResult["checks"] = {}
  names.forEach((n, i) => { result[n] = out[i] })
  return { ok: out.every((v) => v === "ok"), checks: result }
}
