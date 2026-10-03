import { retrieveCustomer } from "@lib/data/customer"
import { Toaster } from "@medusajs/ui"
import AccountLayout from "@modules/account/templates/account-layout"
import { NameStep } from "@modules/account/templates/login-template"

export const metadata = { robots: { index: false, follow: false } }

export default async function AccountPageLayout({
  dashboard,
  login,
}: {
  dashboard?: React.ReactNode
  login?: React.ReactNode
}) {
  const customer = await retrieveCustomer().catch(() => null)

  return (
    <AccountLayout customer={customer}>
      {!customer ? login : customer.first_name ? dashboard : <NameStep>{dashboard}</NameStep>}
      <Toaster />
    </AccountLayout>
  )
}
