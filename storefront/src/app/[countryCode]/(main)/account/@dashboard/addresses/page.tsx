import { Metadata } from "next"
import { notFound } from "next/navigation"

import AddressBook from "@modules/account/components/address-book"
import { LargeTitle } from "@modules/mobile/list"

import { getRegion } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"
import { getT } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Addresses", "ঠিকানা"), description: "View your addresses" }
}

export default async function Addresses(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params
  const { countryCode } = params
  const customer = await retrieveCustomer()
  const region = await getRegion(countryCode)
  const t = await getT()

  if (!customer || !region) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="addresses-page-wrapper">
      <LargeTitle title={t("Addresses", "ঠিকানা")} sub={t("Saved addresses appear at checkout.", "সেভ করা ঠিকানা অর্ডারের সময় পাবেন।")} className="-mx-4" />
      <div className="mb-8 hidden flex-col gap-y-4 small:flex">
        <h1 className="text-2xl-semi">{t("Delivery addresses", "ডেলিভারির ঠিকানা")}</h1>
        <p className="text-base-regular">
          {t("Add as many delivery addresses as you like. Saved addresses are ready to pick at checkout.", "যত খুশি ডেলিভারির ঠিকানা যোগ করুন। সেভ করা ঠিকানা অর্ডারের সময় বেছে নিতে পারবেন।")}
        </p>
      </div>
      <AddressBook customer={customer} region={region} />
    </div>
  )
}
