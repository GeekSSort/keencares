/**
 * What the server says when something is refused, in Bangla, for staff who do not read English. A message not listed here is shown
 * as it is. $1, $2 are the numbers or names in the English one. Add the line when a new refusal is added that shop staff can meet.
 */
const WORDS: [RegExp, string][] = [
  [/^No internet: the shop cannot be reached/, "ইন্টারনেট নেই: দোকানের সার্ভারে পৌঁছানো যাচ্ছে না। বিক্রি চালাতে অফলাইন টিল খুলুন।"],
  [/^The shop's region is not set up/, "দোকানের এলাকা সেট করা নেই, তাই দাম আসছে না। মালিককে জানান।"],
  [/^That mobile number is not valid|^That is not a (valid )?mobile number|^Customer phone number is missing/, "মোবাইল নম্বরটি ঠিক নেই (01XXXXXXXXX)"],
  [/^Enter the customer's mobile number to sell on credit/, "বাকিতে বিক্রি করতে ক্রেতার মোবাইল নম্বর দিন"],
  [/^Enter the bKash transaction ID/, "ক্রেতার পেমেন্টের মেসেজ থেকে বিকাশ ট্রানজ্যাকশন আইডি দিন (যেমন AGK7X2L9QP)"],
  [/^The discount \((৳[\d.,]+)\) is more than the sale/, "ছাড় $1 বিক্রির চেয়ে বেশি"],
  [/^This login can give up to (\d+)% off \((৳[\d.,]+)/, "আপনি সর্বোচ্চ $1% ($2) ছাড় দিতে পারেন। বেশি দিতে মালিককে বলুন।"],
  [/^There is not enough stock left/, "স্টকে যথেষ্ট পণ্য নেই। পরিমাণ দেখে আবার চেষ্টা করুন।"],
  [/^That is not a receipt number/, "এটা রসিদ নম্বর নয়। রসিদের বারকোড স্ক্যান করুন, অথবা নম্বর লিখুন (KC-209)।"],
  [/^No order has the number (KC-\d+)/, "$1 নম্বরে কোনো অর্ডার নেই"],
  [/^No sale has the offline receipt (\S+)\./, "$1 রসিদের কোনো বিক্রি পাওয়া যায়নি। আজকের হলে হয়তো এখনো সার্ভারে যায়নি।"],
  [/^This order was cancelled, so nothing can be returned/, "অর্ডারটি বাতিল, তাই কিছু ফেরত নেওয়া যাবে না"],
  [/^Only (\d+) of "(.*)" can still be returned/, "“$2” আর $1টি ফেরত নেওয়া যাবে"],
  [/^Only (৳[\d.,]+) is still owed on this sale, and this return is worth (৳[\d.,]+)/, "এই বিক্রিতে বাকি আছে $1, ফেরতের দাম $2। টাকা নগদে ফেরত দিন।"],
  [/^Nothing is owed on this sale/, "এই বিক্রিতে কোনো বাকি নেই। নগদ, বিকাশ বা কার্ডে ফেরত দিন।"],
  [/^A sale paid in two parts or on credit cannot be changed/, "দুই ভাগে বা বাকিতে বিক্রি এখানে বদলানো যায় না। ফেরত নিয়ে আবার বিক্রি করুন।"],
  [/^This number does not owe anything/, "এই নম্বরে কোনো বাকি নেই"],
  [/^This customer only owes (৳[\d.,]+)/, "এই ক্রেতার বাকি মাত্র $1"],
  [/^Another product already uses this barcode/, "এই বারকোড অন্য একটি পণ্যে আছে"],
  [/^Product not found|^A product on this purchase no longer exists/, "পণ্যটি পাওয়া যায়নি"],
  [/^Order not found|^Sale not found/, "পাওয়া যায়নি"],
  [/^The amount paid is more than the purchase total/, "দেওয়া টাকা মোট কেনার চেয়ে বেশি"],
  [/^Only (৳[\d.,]+) is still owed on this purchase/, "এই কেনায় বাকি আছে মাত্র $1"],
  [/^You only owe (.*) (৳[\d.,]+)/, "$1-এর পাওনা মাত্র $2"],
  [/^Enter how many are on the shelf first/, "আগে তাকে কয়টি আছে লিখুন, তারপর নষ্ট মাল বাদ দিন"],
  [/^Only (\d+) are on the shelf/, "তাকে আছে মাত্র $1টি"],
  [/^Only the most recent closing can be corrected/, "শুধু শেষ দিনের হিসাব ঠিক করা যায়"],
  [/^Choose the month and year printed on the pack/, "প্যাকেটে লেখা মাস ও বছর বেছে নিন"],
  [/^The old price must be higher than the selling price \((৳[\d.,]+)/, "আগের দাম বিক্রি দাম ($1) থেকে বেশি হতে হবে"],
  [/^This product is in an automatic sale/, "পণ্যটি অটোমেটিক সেলে আছে; বিক্রি দাম বদলান"],
  [/did not answer in time/, "কুরিয়ার সময়মতো উত্তর দেয়নি। আবার বুক করার আগে কুরিয়ারের প্যানেলে দেখে নিন।"],
  [/is not offered for new parcels|is switched off or has no keys/, "এই কুরিয়ার চালু নেই। কুরিয়ার সেটিংস দেখুন।"],
  [/^Order is cancelled/, "অর্ডারটি বাতিল হয়েছে"],
  [/^Parcel already booked|^Order is already with the courier/, "পার্সেল আগেই কুরিয়ারে গেছে"],
  [/^Order is already delivered/, "অর্ডারটি আগেই পৌঁছে গেছে"],
  [/^The goods were put back on the shelf/, "মাল স্টকে তোলা আছে। আগে সেটা ফিরিয়ে নিন।"],
  [/^These goods are already back on the shelf/, "মাল আগেই স্টকে উঠেছে"],
  [/^You cannot take the owner role away from your own login/, "নিজের লগইন থেকে মালিকের ক্ষমতা সরানো যায় না"],
  [/^Failed to fetch|^NetworkError|^Load failed/, "ইন্টারনেট সংযোগ নেই। আবার চেষ্টা করুন।"],
  [/^Unauthorized/, "আবার লগইন করুন"],
  [/too many/i, "অনেকবার চেষ্টা হয়েছে। একটু পরে আবার করুন।"],
]

export function inBangla(message: string): string {
  for (const [pattern, bn] of WORDS) {
    const found = message.match(pattern)
    if (found) return bn.replace(/\$(\d)/g, (_, i) => found[Number(i)] ?? "")
  }
  return message
}
