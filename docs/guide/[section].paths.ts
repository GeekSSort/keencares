import { sections } from "../.vitepress/readme"

export default {
  paths: () => sections().map((s) => ({ params: { section: s.slug }, content: s.content })),
}
