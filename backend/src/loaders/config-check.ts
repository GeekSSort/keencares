import { MedusaContainer } from "@medusajs/framework/types"
import { configProblems } from "../lib/config-check"

/** At boot, in production only: say in the log what the environment leaves switched off. Never stops the server. */
export default async function configCheck(container: MedusaContainer) {
  if (process.env.NODE_ENV !== "production") return
  const logger = container.resolve("logger")
  for (const problem of configProblems(process.env)) logger.warn(`[config] ${problem}`)
}
