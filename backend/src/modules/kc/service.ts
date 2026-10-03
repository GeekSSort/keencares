import { MedusaService } from "@medusajs/framework/utils"
import Banner from "./models/banner"
import Bundle from "./models/bundle"
import OtpCode from "./models/otp-code"
import Popup from "./models/popup"
import Review from "./models/review"
import StockAlert from "./models/stock-alert"
import SupportTicket from "./models/support-ticket"

class KcModuleService extends MedusaService({ Review, StockAlert, SupportTicket, OtpCode, Popup, Bundle, Banner }) {}

export default KcModuleService
