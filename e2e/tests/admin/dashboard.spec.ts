import { test, expect } from "../../fixtures"

/**
 * The dashboard figures the owner asked for (net sales, orders today, confirmation / delivery / cancellation
 * rates) and the "Add expense" shortcut. The formulas themselves are unit-tested in backend finance.unit.spec.ts;
 * this checks they reach the page, add up with what the API reports, and lead where they say.
 */
test.describe("Admin dashboard", () => {
  test("shows today's orders, net sales and the three order rates, as the API reports them", async ({ adminShell, request }) => {
    const d = await (await request.get("/admin/kc/dashboard")).json()
    const { kpis } = d
    // the rates are whole percents of what has an answer, or nothing yet
    for (const r of ["confirmation_rate", "delivery_rate", "cancellation_rate"]) {
      const v = kpis.rates[r]
      expect(v === null || (Number.isInteger(v) && v >= 0 && v <= 100), `${r} = ${v}`).toBeTruthy()
    }
    expect(kpis.rates.confirmed + kpis.rates.refused).toBeLessThanOrEqual(kpis.rates.placed)
    expect(kpis.orders_today.counter).toBeLessThanOrEqual(kpis.orders_today.all)
    // net sales leave delivery charges out and refunds off, so they never exceed what was ordered
    expect(kpis.net_today).toBeLessThanOrEqual(d.today.total + 0.005)

    await adminShell.open("/dashboard", "Sales today")
    const pct = (n: number | null) => (n === null ? "–" : `${n}%`)
    // other tests add orders while this runs, so the page may be a little newer than the API read above
    expect(Number(await adminShell.tileValue("Orders today"))).toBeGreaterThanOrEqual(kpis.orders_today.all)
    await expect(adminShell.tile("Net sales today")).toBeVisible()
    for (const [label, value] of [["Confirmation rate", kpis.rates.confirmation_rate], ["Delivery success rate", kpis.rates.delivery_rate], ["Cancellation rate", kpis.rates.cancellation_rate]] as const) {
      expect(await adminShell.tileValue(label), label).toMatch(/^(–|\d{1,3}%)$/)
      if (value === null) expect(await adminShell.tileValue(label)).toBe(pct(value))
    }
    // the cancellation tile opens the cancelled orders
    await adminShell.tile("Cancellation rate").click()
    await expect(adminShell.page).toHaveURL(/\/cod-queue\?tab=cancelled/)
  })

  test("Add expense on the dashboard lands on the expense choices, and the expense saves and deletes", async ({ adminShell, request }) => {
    const amount = 1000 + Math.floor(Math.random() * 8000)
    const shown = `৳${amount.toLocaleString("en-IN")}`
    const month = async () => (await (await request.get("/admin/kc/dashboard")).json()).money.expenses_month as number
    const before = await month()

    await adminShell.open("/dashboard", "Sales today")
    await adminShell.addExpense.click()
    await expect(adminShell.page).toHaveURL(/\/expenses\?add=1/)
    // the keys are on the first choice, so the number keys or Enter work straight away
    await expect(adminShell.expenseKind("Rent")).toBeFocused()

    await adminShell.expenseKind("Other").click()
    await adminShell.expenseAmount.fill(String(amount))
    await adminShell.expenseAmount.press("Enter")
    await expect(adminShell.deleteExpenseButton(`Other ${shown}`)).toBeVisible()
    await expect.poll(month).toBe(before + amount)

    await adminShell.deleteExpense(`Other ${shown}`)
    await expect(adminShell.deleteExpenseButton(`Other ${shown}`)).toHaveCount(0)
    await expect.poll(month).toBe(before)
  })
})
