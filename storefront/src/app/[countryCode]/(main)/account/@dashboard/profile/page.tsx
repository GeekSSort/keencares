import { Metadata } from "next"

import ProfilePhone from "@modules/account//components/profile-phone"
import ProfileBillingAddress from "@modules/account/components/profile-billing-address"
import ProfileEmail from "@modules/account/components/profile-email"
import ProfileName from "@modules/account/components/profile-name"
import ProfilePassword from "@modules/account/components/profile-password"

import { LargeTitle } from "@modules/mobile/list"
import { notFound } from "next/navigation"
import { listRegions } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"
import { getT } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Profile", "প্রোফাইল"), description: "View and edit your KeenCares profile." }
}

export default async function Profile() {
  const customer = await retrieveCustomer()
  const regions = await listRegions()
  const t = await getT()

  if (!customer || !regions) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="profile-page-wrapper">
      <LargeTitle title={t("Profile", "প্রোফাইল")} className="-mx-4" />
      <div className="mb-8 hidden flex-col gap-y-4 small:flex">
        <h1 className="text-2xl-semi">{t("Profile", "প্রোফাইল")}</h1>
        <p className="text-base-regular">
          {t("See and change your name, email, mobile number and billing address.", "আপনার নাম, ইমেইল, মোবাইল নম্বর ও বিলিং ঠিকানা দেখুন ও পরিবর্তন করুন।")}
        </p>
      </div>
      <div className="flex w-full flex-col gap-y-5 rounded-2xl bg-white p-4 small:gap-y-8 small:rounded-none small:bg-transparent small:p-0">
        <ProfileName customer={customer} />
        <Divider />
        <ProfileEmail customer={customer} />
        <Divider />
        <ProfilePhone customer={customer} />
        <Divider />
        {/* <ProfilePassword customer={customer} />
        <Divider /> */}
        <ProfileBillingAddress customer={customer} regions={regions} />
      </div>
    </div>
  )
}

const Divider = () => {
  return <div className="w-full h-px bg-gray-200" />
}
