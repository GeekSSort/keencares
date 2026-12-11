import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { MedusaError } from "@medusajs/framework/utils"
import { orderPhoneProblem } from "../../lib/order-rules"
import { hiddenInCartProblem } from "../../lib/website"

/**
 * Runs before an order is created and before any payment is authorised, for every way of placing one (the website, the app, a direct Store API
 * call, the till). A cart without a valid mobile number, or with a product that has since been hidden from the website, stops here with a clear
 * message, so no money is taken for an order the shop could not confirm or deliver. See `lib/order-rules.ts` and `lib/website.ts`.
 */
completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  const problem = orderPhoneProblem(cart as any) || (await hiddenInCartProblem(container, (cart as any).id))
  if (problem) throw new MedusaError(MedusaError.Types.INVALID_DATA, problem)
})
