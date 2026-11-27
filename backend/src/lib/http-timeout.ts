/**
 * How long the shop waits for a provider (a courier, a payment gateway, the SMS gateway). Without a limit a provider that accepts the connection
 * and then says nothing holds the request forever, and with it the lock around it (the per-order lock of `lib/order-lifecycle.ts`, the per-cart
 * lock of `lib/checkout.ts`): that order or cart is frozen until the server restarts. Leaf file: modules import it.
 */
export const PROVIDER_TIMEOUT_MS = 20_000

/** A signal that aborts after `ms`. Pass it as `signal` to `fetch`; a caller's own `signal` should win, so spread theirs after it. */
export const timeoutSignal = (ms: number = PROVIDER_TIMEOUT_MS): AbortSignal => AbortSignal.timeout(ms)

/** True for the error `fetch` throws when `timeoutSignal` fired. */
export const isTimeout = (e: unknown): boolean => ["TimeoutError", "AbortError"].includes((e as { name?: string })?.name || "")
