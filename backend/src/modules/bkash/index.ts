import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import BkashProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [BkashProviderService] })
