import { getDeliveryRules } from "@lib/data/kc"
import { SKILLS, sha256 } from "@lib/util/agent-skills"
import { getBaseURL } from "@lib/util/env"

/** Agent Skills Discovery Index (RFC v0.2.0): each skill with the sha256 of the SKILL.md served at its url. */
export async function GET() {
  const b = getBaseURL()
  const delivery = await getDeliveryRules()
  const skills = SKILLS.map((s) => ({
    name: s.name,
    type: "skill-md",
    description: s.description,
    url: `${b}/.well-known/agent-skills/${s.name}/SKILL.md`,
    digest: `sha256:${sha256(s.body(delivery))}`,
  }))
  return new Response(JSON.stringify({ $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json", skills }), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" },
  })
}
