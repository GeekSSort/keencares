import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/** Wrong staff passwords are limited per address; signing in correctly never counts against it. */
test("a staff password cannot be guessed over and over, and right sign-ins are not counted", async ({ request }) => {
  test.skip(!ENV.adminEmail || !ENV.adminPassword, "needs the local admin login (e2e/.env)")
  // each run speaks from an address of its own (trusted here because the caller is local), so it cannot lock out the other tests
  const from = () => ({ "x-forwarded-for": `10.${Math.floor(Math.random() * 200) + 20}.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200) + 1}` })
  const signIn = (headers: Record<string, string>, password: string) =>
    request.post(`${ENV.backend}/auth/user/emailpass`, { headers, data: { email: ENV.adminEmail, password } }).then((r) => r.status())

  const careful = from()
  for (let i = 0; i < 12; i++) expect(await signIn(careful, ENV.adminPassword), `right sign-in ${i + 1}`).toBe(200)

  const guesser = from()
  for (let i = 0; i < 10; i++) expect(await signIn(guesser, "not-the-password"), `wrong try ${i + 1}`).toBe(401)
  expect(await signIn(guesser, "not-the-password")).toBe(429)
  expect(await signIn(guesser, ENV.adminPassword), "even the right password waits once the tries are used up").toBe(429)
  expect(await signIn(from(), ENV.adminPassword), "another address is not affected").toBe(200)
})
