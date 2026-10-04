import type { T } from "@lib/i18n"

/** Turns the API's validation text ("Invalid request: Value for field 'phone' too small…") into something a customer can act on. */
export const friendlyError = (message: string, fallback: string, t: T = (en) => en) =>
  !/^Invalid request/i.test(message)
    ? message || fallback
    : /phone/i.test(message)
      ? t("Enter your 11-digit mobile number, e.g. 01712345678.", "11 সংখ্যার মোবাইল নম্বর দিন, যেমন 01712345678।")
      : /email/i.test(message)
        ? t("That email address doesn't look right.", "ইমেইল ঠিকানাটি সঠিক মনে হচ্ছে না।")
        : t("Please check the details and try again.", "তথ্যগুলো দেখে আবার চেষ্টা করুন।")
