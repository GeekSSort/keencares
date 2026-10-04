import { z } from "@medusajs/framework/zod"

export const EXPENSE_CATEGORIES = ["rent", "salaries", "ads", "courier", "packaging", "utilities", "payment_fees", "stock_purchase_other", "other"] as const

export const ExpenseBody = z.object({
  spent_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.number().int("Use whole taka").min(1, "Enter the amount").max(100000000),
  note: z.string().trim().max(200).nullish(),
})
export type ExpenseBodyType = z.infer<typeof ExpenseBody>
