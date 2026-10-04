import { test, expect, requireMocks } from "../../fixtures"
import { customer, OUTSIDE_DHAKA_DISTRICT, taka } from "../../config/test-data"

test.describe("Checkout - totals, delivery and submission", () => {
  test.beforeEach(requireMocks)

  test("checkout total = bag total + delivery charge, inside and outside Dhaka", async ({ productInBag, cart, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await cart.goto()
    const bagTotal = await cart.total()
    await checkout.goto()
    for (const district of ["Dhaka City", OUTSIDE_DHAKA_DISTRICT]) {
      await checkout.chooseDistrict(district)
      expect(await checkout.settledTotal(bagTotal), `total for ${district}`).toBe(bagTotal + (await checkout.deliveryCharge()))
    }
  })

  test("outside-Dhaka delivery costs more than inside-Dhaka", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await checkout.chooseDistrict("Dhaka City")
    const inside = await checkout.deliveryCharge()
    await checkout.chooseDistrict(OUTSIDE_DHAKA_DISTRICT)
    await expect.poll(() => checkout.deliveryCharge()).toBeGreaterThan(inside)
  })

  test("an outside-Dhaka order is placed and the SMS total matches the page total", async ({ productInBag, cart, checkout, orderConfirmed, mocks }) => {
    expect(productInBag.handle).toBeTruthy()
    await cart.goto()
    const bagTotal = await cart.total()
    const c = customer({ district: OUTSIDE_DHAKA_DISTRICT, area: "Sadar" })
    await checkout.goto()
    await checkout.fill(c)
    const total = await checkout.settledTotal(bagTotal)
    await checkout.placeOrder()
    await orderConfirmed.expectThankYou(c.name)
    const sms = await mocks.orderSms(c.phone)
    expect(taka(sms.text.split("মোট")[1].split("।")[0]), "total in the order SMS").toBe(total)
  })

  test("double-clicking Place order creates one order, not two", async ({ productInBag, checkout, orderConfirmed, mocks }) => {
    expect(productInBag.handle).toBeTruthy()
    const c = customer()
    await checkout.goto()
    await checkout.fill(c)
    await checkout.placeOrderButton.dblclick()
    await orderConfirmed.expectThankYou(c.name)
    await mocks.orderSms(c.phone)
    expect(await mocks.smsMatching(c.phone, /পেয়েছি/), "the customer was texted about more than one order").toHaveLength(1)
  })

  test("the bag is empty after an order, and reloading the thank-you page does not re-order", async ({ placedOrder, orderConfirmed, cart, mocks }) => {
    await orderConfirmed.page.reload()
    await orderConfirmed.expectThankYou(placedOrder.customer.name)
    await cart.goto()
    await cart.expectEmpty()
    expect(await mocks.smsMatching(placedOrder.customer.phone, /পেয়েছি/)).toHaveLength(1)
  })

  test("contact details are remembered for the next checkout on this device", async ({ placedOrder, productPage, checkout }) => {
    await productPage.goto(placedOrder.product.handle)
    await productPage.addToBag()
    await checkout.goto()
    await expect(checkout.nameInput).toHaveValue(placedOrder.customer.name)
    await expect(checkout.phoneInput).toHaveValue(placedOrder.customer.phone)
    await expect(checkout.addressInput).toHaveValue(placedOrder.customer.address)
  })

  test("opening checkout with an empty bag does not show an order form", async ({ checkout }) => {
    await checkout.open("/checkout")
    await expect(checkout.placeOrderButtons).toHaveCount(0)
  })
})
