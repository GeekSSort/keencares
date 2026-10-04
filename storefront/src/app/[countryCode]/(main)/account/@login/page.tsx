import { Metadata } from "next"

import LoginTemplate from "@modules/account/templates/login-template"
import { getT } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Sign in", "লগইন"), description: "Sign in to your KeenCares account." }
}

export default function Login() {
  return <LoginTemplate />
}
