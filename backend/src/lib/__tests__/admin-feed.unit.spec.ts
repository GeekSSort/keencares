import { FEED, tellAdmins } from "../admin-feed"

describe("admin bell lines", () => {
  it("names the order, the money and the next step", () => {
    const n = FEED.order({ no: 3301, total: 2260, cod: true, name: "Rahim", place: "Dhaka City", items: 3 })
    expect(n.title).toBe("New order #3301")
    expect(n.description).toBe("৳2,260 · Cash on delivery · Rahim, Dhaka City · 3 items. Confirm it on the Order desk.")
    expect(FEED.order({ no: 1, total: 500, cod: false, name: "", place: "", items: 1 }).description).toBe("৳500 · Paid online · 1 item. Confirm it on the Order desk.")
  })
  it("shortens a long ticket to one line", () => {
    const n = FEED.ticket({ number: "KC-T261220-AB12", name: "Mita", topic: "Delivery", message: "Where is\nmy parcel? " + "x".repeat(200) })
    expect(n.title).toBe("Support ticket KC-T261220-AB12")
    expect(n.description.startsWith("Delivery · Mita: “Where is my parcel? x")).toBe(true)
    expect(n.description.endsWith("…”")).toBe(true)
  })
  it("never throws when the notification module fails", async () => {
    const container: any = { resolve: () => ({ createNotifications: async () => { throw new Error("down") } }) }
    const log = jest.spyOn(console, "error").mockImplementation(() => {})
    await expect(tellAdmins(container, { title: "t", description: "d" })).resolves.toBeUndefined()
    log.mockRestore()
  })
  it("writes to the feed channel for every login", async () => {
    const sent: any[] = []
    const container: any = { resolve: () => ({ createNotifications: async (n: any) => { sent.push(n) } }) }
    await tellAdmins(container, FEED.paidNoOrder({ gateway: "bKash", amount: 990, ref: "TRX1" }))
    expect(sent[0]).toMatchObject({ to: "", channel: "feed", template: "admin-ui", data: { title: "Paid, but no order (bKash)" } })
  })
})
