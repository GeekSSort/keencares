/** Whole taka as ৳1,02,640. An amount that carries paisa (a percentage discount) keeps them: ৳544.05. */
export const taka = (n: number) => {
  const v = Math.round((Number(n) || 0) * 100) / 100
  return "৳" + v.toLocaleString("en-IN", Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
