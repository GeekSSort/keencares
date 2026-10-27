// The daily SMS cap is a spend guard: once the day's limit is reached, no more texts go to the gateway.
describe("sendSms daily cap", () => {
  it("sends up to the cap, then skips further messages the same day", async () => {
    process.env.SMS_DAILY_CAP = "2"
    let sent = 0
    const stub: any = {
      warn() {}, error() {}, info() {},
      createNotifications: async () => { sent++ },
    }
    const container: any = { resolve: () => stub }

    // isolate so the module picks up SMS_DAILY_CAP=2 and starts with a fresh counter
    let sendSms!: typeof import("../sms").sendSms
    jest.isolateModules(() => { sendSms = require("../sms").sendSms })

    const a = await sendSms(container, "01712345678", "one")
    const b = await sendSms(container, "01712345678", "two")
    const c = await sendSms(container, "01712345678", "three")

    expect([a, b, c]).toEqual([true, true, false]) // third is over the cap
    expect(sent).toBe(2)                            // and never reached the gateway
  })
})
