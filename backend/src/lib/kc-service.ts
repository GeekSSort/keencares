import { MedusaContainer } from "@medusajs/framework/types"
import { KC_MODULE } from "../modules/kc"
import type KcService from "../modules/kc/service"

/** The shop's own data module (reviews, bundles, expenses, purchases, contacts, ...): `kc(container).listX(...)`. */
export const kc = (c: MedusaContainer) => c.resolve<KcService>(KC_MODULE)
