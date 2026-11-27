import http from "node:http"
import { AddressInfo } from "node:net"
import { PROVIDER_TIMEOUT_MS, isTimeout, timeoutSignal } from "../http-timeout"

describe("provider time limit", () => {
  it("is twenty seconds", () => {
    expect(PROVIDER_TIMEOUT_MS).toBe(20_000)
  })

  it("aborts a fetch to a server that accepts the connection and then says nothing", async () => {
    // a provider that hangs: it never answers. Without a limit this fetch (and any lock around it) would wait for ever.
    const server = http.createServer(() => undefined)
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
    const { port } = server.address() as AddressInfo
    const started = Date.now()
    let error: unknown
    try {
      await fetch(`http://127.0.0.1:${port}/`, { signal: timeoutSignal(150) })
    } catch (e) {
      error = e
    }
    server.closeAllConnections?.()
    await new Promise((r) => server.close(r))
    expect(isTimeout(error)).toBe(true)
    expect(Date.now() - started).toBeLessThan(3_000)
  })

  it("recognises timeouts and nothing else", () => {
    expect(isTimeout({ name: "TimeoutError" })).toBe(true)
    expect(isTimeout({ name: "AbortError" })).toBe(true)
    expect(isTimeout(new Error("boom"))).toBe(false)
    expect(isTimeout(null)).toBe(false)
  })
})
