import { specFor, swaggerPage } from "../api-docs"
import spec from "../../api/docs/spec"

describe("the API docs", () => {
  it("serves the spec with a relative server so it works from any address", () => {
    const s = specFor(spec)
    expect(s.servers).toEqual([{ url: "/", description: "This server" }])
    expect(Object.keys(s.paths)).toEqual(Object.keys(spec.paths))
  })

  it("has the shop's endpoints, each with a response and a way to authenticate", () => {
    const store = Object.entries(spec.paths).filter(([p]) => p.startsWith("/store/"))
    expect(store.length).toBeGreaterThan(30)
    for (const [path, ops] of Object.entries<any>(spec.paths)) {
      for (const [method, op] of Object.entries<any>(ops)) {
        if (!op.responses) throw new Error(`${method} ${path} has no responses`)
        if (path.startsWith("/store/") && !op.security) throw new Error(`${method} ${path} has no security`)
      }
    }
    expect(Object.keys(spec.components.securitySchemes)).toEqual(["publishableKey", "customerToken", "adminToken"])
  })

  it("documents the staff app: a staff sign-in and admin routes that need the staff token", () => {
    expect(spec.paths["/auth/user/emailpass"].post).toBeTruthy()
    const admin = Object.entries<any>(spec.paths).filter(([p]) => p.startsWith("/admin/"))
    expect(admin.length).toBeGreaterThan(40)
    for (const [path, ops] of admin) {
      for (const [method, op] of Object.entries<any>(ops)) {
        if (!JSON.stringify(op.security).includes("adminToken")) throw new Error(`${method} ${path} does not ask for the staff token`)
      }
    }
  })

  it("the page loads a pinned Swagger UI and reads the spec from the address it is given", () => {
    const page = swaggerPage("/docs/openapi.json")
    expect(page).toContain("swagger-ui/5.17.14/swagger-ui-bundle.min.js")
    expect(page).toContain('url: "/docs/openapi.json"')
  })
})
