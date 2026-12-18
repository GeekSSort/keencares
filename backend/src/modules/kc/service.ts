import { MedusaService } from "@medusajs/framework/utils"
import Activity from "./models/activity"
import AdLead from "./models/ad-lead"
import AdPage from "./models/ad-page"
import Banner from "./models/banner"
import Bundle from "./models/bundle"
import CashClosing from "./models/cash-closing"
import Contact from "./models/contact"
import DrawerPayout from "./models/drawer-payout"
import Expense from "./models/expense"
import HeldSale from "./models/held-sale"
import LoyaltyEntry from "./models/loyalty-entry"
import OfferPage from "./models/offer-page"
import OtpCode from "./models/otp-code"
import Popup from "./models/popup"
import Purchase from "./models/purchase"
import Review from "./models/review"
import StockAlert from "./models/stock-alert"
import SupportTicket from "./models/support-ticket"
import WriteOff from "./models/write-off"

class KcModuleService extends MedusaService({ Review, StockAlert, SupportTicket, OtpCode, Popup, Bundle, Banner, Expense, Purchase, CashClosing, Activity, WriteOff, Contact, DrawerPayout, LoyaltyEntry, HeldSale, OfferPage, AdPage, AdLead }) {}

export default KcModuleService
