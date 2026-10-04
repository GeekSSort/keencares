import { test as setup } from "../../fixtures"
import { ENV } from "../../config/env"

/** Signs the dedicated E2E admin in once and saves the session for the admin project. */
setup("sign in to the admin", async ({ adminLogin }) => {
  await adminLogin.goto()
  await adminLogin.signIn(ENV.adminEmail, ENV.adminPassword)
  await adminLogin.expectSignedIn()
  await adminLogin.page.context().storageState({ path: ".auth/admin.json" })
})
