// Run: node --experimental-strip-types src/lib/util/shop-details.check.mts
import assert from "node:assert/strict"
import { mergeShopDetails, telOf, waOf, type ShopInfo } from "./shop-details.ts"

const base: ShopInfo = {
  phone: "+8801621020044", phoneDisplay: "+88 016210-20044", ownPhone: false, altPhone: "", altPhoneDisplay: "", whatsapp: "", email: "a@b.com",
  hours: "9 to 9", hoursBn: "৯টা-৯টা", ownHours: false, address: "Old road", area: "Azimpur, Dhaka", areaBn: "আজিমপুর, ঢাকা", mapUrl: "https://m.example",
  facebook: "https://f.example", instagram: "https://i.example", youtube: "", tiktok: "", tagline: "Right product", taglineBn: "সঠিক পণ্য", about: "About", aboutBn: "পরিচিতি",
}

assert.equal(telOf("+88 016210-20044"), "+8801621020044")
assert.equal(telOf("01886-298005"), "+8801886298005")
assert.equal(telOf("8801886298005"), "+8801886298005")
assert.equal(waOf("01886 298005"), "8801886298005")

// nothing saved, or only blanks: exactly what the shop had
assert.deepEqual(mergeShopDetails(undefined, base), base)
assert.deepEqual(mergeShopDetails({ phone: "  ", email: "" }, base), base)

const own = mergeShopDetails({ phone: "01711-000000", hours_en: "10 to 6", tagline_bn: "নতুন লাইন", whatsapp: "01711000000" }, base)
assert.equal(own.phone, "+8801711000000")
assert.equal(own.phoneDisplay, "01711-000000")
assert.equal(own.ownPhone, true)
assert.equal(own.whatsapp, "8801711000000")
assert.equal(own.hours, "10 to 6")
assert.equal(own.hoursBn, "10 to 6") // not the old Bangla hours, which would now be wrong
assert.equal(own.ownHours, true)
assert.equal(own.taglineBn, "নতুন লাইন")
assert.equal(own.tagline, "Right product")
assert.equal(own.email, "a@b.com")
// no link, no button; a typed one shows
assert.equal(own.youtube, "")
assert.equal(mergeShopDetails({ youtube: "https://youtube.com/@k", tiktok: "https://tiktok.com/@k" }, base).tiktok, "https://tiktok.com/@k")
console.log("shop details: ok")
