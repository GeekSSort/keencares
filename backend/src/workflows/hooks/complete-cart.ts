import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { MedusaError } from "@medusajs/framework/utils"
import { orderPhoneProblem } from "../../lib/order-rules"

/**
 * Runs before an order is created and before any payment is authorised, for every way of placing one (the website, the app, a direct Store API
 * call, the till). A cart without a valid mobile number stops here with a clear message, so no money is taken for an order the shop could not
 * confirm or deliver. See `lib/order-rules.ts`.
 */
completeCartWorkflow.hooks.validate(async ({ cart }) => {
  const problem = orderPhoneProblem(cart as any)
  if (problem) throw new MedusaError(MedusaError.Types.INVALID_DATA, problem)
})
