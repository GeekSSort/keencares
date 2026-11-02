import { TOOLS } from "@lib/mcp-tools"
import { getBaseURL } from "@lib/util/env"

/** MCP Server Card (SEP-1649): how an agent finds and connects to the shop's MCP server. */
export function GET() {
  const b = getBaseURL()
  return new Response(
    JSON.stringify({
      serverInfo: { name: "keencares", title: "KeenCares catalogue", version: "1.0.0" },
      description: "Read-only search of the KeenCares catalogue (original healthcare, supplements, beauty and baby care, Bangladesh).",
      transport: { type: "streamable-http", endpoint: `${b}/mcp` },
      endpoint: `${b}/mcp`,
      capabilities: { tools: { listChanged: false } },
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
      authentication: { required: false },
    }),
    { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } }
  )
}
