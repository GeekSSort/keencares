"use client"

import { useEffect } from "react"

// the same two read-only tools as the MCP server (app/mcp), offered to an AI agent that lives in the browser
const TOOLS = [
  {
    name: "search_products",
    description: "Search the KeenCares catalogue (original healthcare, supplements, beauty and baby care in Bangladesh). Returns title, price in BDT, stock and page address.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "What to look for" }, limit: { type: "integer", minimum: 1, maximum: 10 } }, required: ["query"] },
  },
  {
    name: "get_product",
    description: "Get one KeenCares product by handle (the last part of its page address).",
    inputSchema: { type: "object", properties: { handle: { type: "string" } }, required: ["handle"] },
  },
]

/** WebMCP: registers the tools on document.modelContext when the browser has it; does nothing otherwise. */
export default function WebMcp() {
  useEffect(() => {
    const mc = (document as any).modelContext
    if (!mc?.registerTool) return
    const ctl = new AbortController()
    for (const t of TOOLS) {
      Promise.resolve(
        mc.registerTool(
          {
            ...t,
            execute: async (args: unknown) => {
              const res = await fetch("/mcp", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: t.name, arguments: args } }),
              })
              return (await res.json()).result
            },
          },
          { signal: ctl.signal }
        )
      ).catch(() => {})
    }
    return () => ctl.abort()
  }, [])
  return null
}
