/** What is typed into a number box, Bangla digits included, with everything else taken out. */
export const digitsOnly = (v: string) => v.replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).replace(/\D/g, "")
