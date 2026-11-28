import { getDeliveryRules } from "@lib/data/kc"
import { SKILLS } from "@lib/util/agent-skills"

export async function GET(_req: Request, { params }: { params: Promise<{ skill: string }> }) {
  const { skill: name } = await params
  const skill = SKILLS.find((s) => s.name === name)
  if (!skill) return new Response("Not found", { status: 404 })
  return new Response(skill.body(await getDeliveryRules()), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } })
}
