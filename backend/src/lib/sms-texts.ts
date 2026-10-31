import { taka } from "./taka"

/** SMS texts. Kept short: Bangla SMS segments are 70 characters. */
export const SMS = {
  otp: (code: string) => `KeenCares লগইন কোড: ${code}। ৫ মিনিট মেয়াদ। কাউকে জানাবেন না।`,
  orderPlaced: (d: { no: string | number; total: number; confirmUrl?: string }) =>
    `KeenCares: অর্ডার #${d.no} পেয়েছি, মোট ${taka(d.total)}।` +
    (d.confirmUrl ? ` নিশ্চিত করুন: ${d.confirmUrl}` : " শীঘ্রই কল করে নিশ্চিত করব।"),
  orderConfirmed: (no: string | number) => `KeenCares: অর্ডার #${no} নিশ্চিত হয়েছে। প্যাক করে কুরিয়ারে দেওয়া হবে।`,
  shipped: (d: { no: string | number; courier: string; tracking?: string; url?: string }) =>
    `KeenCares: অর্ডার #${d.no} ${d.courier}-এ পাঠানো হয়েছে।` +
    (d.tracking ? ` ট্র্যাকিং: ${d.tracking}` : "") +
    (d.url ? ` ${d.url}` : ""),
  delivered: (no: string | number) => `KeenCares: অর্ডার #${no} ডেলিভারি হয়েছে। ধন্যবাদ!`,
  cancelled: (no: string | number) => `KeenCares: অর্ডার #${no} বাতিল করা হয়েছে। প্রশ্ন থাকলে কল করুন।`,
  abandoned: (url: string) => `KeenCares: আপনার কার্টে পণ্য রয়ে গেছে। অর্ডার শেষ করুন: ${url}`,
  backInStock: (title: string, url: string) => `KeenCares: "${title.slice(0, 40)}" আবার স্টকে এসেছে। ${url}`,
  refill: (title: string, url: string) => `KeenCares: "${title.slice(0, 40)}" শেষের দিকে? আবার অর্ডার করুন: ${url}`,
  // to the owner when the day is closed; diff < 0 = the drawer was short
  dayClosed: (d: { sales: number; orders: number; profit: number; diff: number }) =>
    `KeenCares আজ: বিক্রি ${taka(d.sales)} (${d.orders}টি), লাভ ${taka(d.profit)}। ক্যাশ ${d.diff === 0 ? "ঠিক আছে" : `${taka(Math.abs(d.diff))} ${d.diff < 0 ? "কম" : "বেশি"}`}।`,
  ticket: (no: string) => `KeenCares: অভিযোগ/প্রশ্ন #${no} পেয়েছি। ৭২ ঘণ্টার মধ্যে জানাবো।`,
}
