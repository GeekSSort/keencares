import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import SslcommerzProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [SslcommerzProviderService] })
