import { defineWidgetConfig } from "@medusajs/admin-sdk"

/** KeenCares logo + title on the admin login page (Medusa's own avatar/heading are hidden by the theme CSS). */
const LoginBrand = () => {
  const logo = (window as any).__KC_LOGO__ as string | undefined
  return (
    <div className="kc-login">
      {logo ? <img src={logo} alt="KeenCares" /> : <strong className="text-2xl text-[#009245]">KeenCares</strong>}
      <h1>Store admin</h1>
      <p>Sign in to manage orders, products and the blog.</p>
      <span className="kc-chip"><i />KeenCares staff only</span>
    </div>
  )
}

export const config = defineWidgetConfig({ zone: "login.before" })
export default LoginBrand
