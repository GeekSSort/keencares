import crypto from "node:crypto"

// letters and digits that cannot be mistaken for each other when read out on the phone (no 0/o, 1/l/i)
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"

/** A password the owner can read out to somebody: 8 characters, easy to say, from a cryptographic source. */
export const newPassword = (length = 8): string => Array.from({ length }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("")
