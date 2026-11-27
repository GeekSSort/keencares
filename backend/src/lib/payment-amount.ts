/** Two money amounts are the same when they match to the paisa (floating point sums such as 0.1 + 0.2 must not count as a difference). */
export const sameAmount = (a: number, b: number): boolean => Math.round(a * 100) === Math.round(b * 100)
