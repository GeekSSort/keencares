import { callTool, TOOLS } from "@lib/mcp-tools"

/**
 * A small read-only MCP server (Streamable HTTP, JSON-RPC over POST): search the catalogue and read a product.
 * No sign-in, nothing is written, nothing about a customer or an order is reachable from here.
 */
const PROTOCOL = "2025-03-26"
const ok = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result })
const fail = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } })

async function handle(msg: any) {
  const { id, method, params } = msg ?? {}
  if (typeof method !== "string") return fail(id ?? null, -32600, "Invalid request")
  if (id === undefined) return null // a notification (e.g. notifications/initialized) gets no answer
  switch (method) {
    case "initialize":
      return ok(id, { protocolVersion: PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: "keencares", version: "1.0.0" }, instructions: "Read-only access to the KeenCares catalogue (Bangladesh). Prices are in BDT." })
    case "ping":
      return ok(id, {})
    case "tools/list":
      return ok(id, { tools: TOOLS })
    case "tools/call":
      try {
        const out = await callTool(String(params?.name), params?.arguments ?? {})
        return ok(id, { content: [{ type: "text", text: JSON.stringify(out) }] })
      } catch (e) {
        return ok(id, { isError: true, content: [{ type: "text", text: (e as Error).message }] })
      }
    default:
      return fail(id, -32601, `Method not found: ${method}`)
  }
}

// A read-only catalogue endpoint needs only a small request; these caps stop an unbounded JSON-RPC batch (each
// search can be heavy) or a huge body from being a cheap way to tie the server up.
const MAX_BODY_BYTES = 64 * 1024
const MAX_BATCH = 20

export async function POST(req: Request) {
  const text = await req.text()
  if (text.length > MAX_BODY_BYTES) return Response.json(fail(null, -32600, "Request too large"), { status: 413 })
  let body: any
  try { body = JSON.parse(text) } catch { return Response.json(fail(null, -32700, "Parse error"), { status: 400 }) }
  if (Array.isArray(body) && body.length > MAX_BATCH) {
    return Response.json(fail(null, -32600, `Too many requests in one batch (max ${MAX_BATCH})`), { status: 400 })
  }
  const out = Array.isArray(body) ? (await Promise.all(body.map(handle))).filter(Boolean) : await handle(body)
  if (out === null || (Array.isArray(out) && !out.length)) return new Response(null, { status: 202 })
  return Response.json(out, { headers: { "access-control-allow-origin": "*", "cache-control": "no-store" } })
}

export const GET = () => new Response("This is an MCP endpoint: POST JSON-RPC to it.", { status: 405, headers: { allow: "POST, OPTIONS" } })

export const OPTIONS = () =>
  new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, mcp-protocol-version, mcp-session-id" } })
