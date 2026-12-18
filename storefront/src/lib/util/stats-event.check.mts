import assert from "node:assert/strict"
import { clickStat, searchTerm } from "./stats-event.ts"

assert.equal(searchTerm("  Kodomo  Shampoo "), "kodomo shampoo")
assert.equal(searchTerm("vitamin d3 2000"), "vitamin d3 2000")
assert.equal(searchTerm("cream 01712-345678"), "cream")
assert.equal(searchTerm("০১৭১২৩৪৫৬৭৮"), null)
assert.equal(searchTerm("someone@example.com"), null)
assert.equal(searchTerm("ab"), null)

assert.equal(clickStat("tel:+8801700000000"), "call-shop")
assert.equal(clickStat("https://wa.me/8801700000000?text=hi"), "whatsapp")
assert.equal(clickStat("https://wa.me/?text=look"), "share")
assert.equal(clickStat("https://www.facebook.com/sharer/sharer.php?u=x"), "share")
assert.equal(clickStat("https://www.facebook.com/keencares"), null)
assert.equal(clickStat("/products/x"), null)
