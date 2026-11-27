// The offline till's queue of saved sales, as plain functions (no Electron, no files), so they can be tested.
// Used by main.js. The queue file is the only record of sales whose goods and money have already changed hands, so it is read carefully.
"use strict"

/**
 * Which saved sales to send next (at most `n`), oldest first. A sale the server has already refused (it carries an `error`) goes to the BACK of
 * the line: before, twenty sales that could never be accepted (a product removed from the shop, say) sat at the head for ever and every sale
 * behind them was never sent, so their stock and money never reached the books. They are still retried, after the rest.
 */
function pickBatch(pending, n = 20) {
  const fresh = pending.filter((s) => !s.error)
  const refused = pending.filter((s) => s.error)
  return [...fresh, ...refused].slice(0, n)
}

/**
 * Reads the queue from its text and the text of its backup. A file that is there but cannot be parsed is NOT an empty queue: it used to read as
 * one, and the next save wiped every waiting sale. Returns `{ queue, problem }`: the queue from the main file, else from the backup, else a fresh
 * one; `problem` says what went wrong, for the screen.
 */
function readQueue(mainText, backupText) {
  const fresh = () => ({ next: 1, pending: [], sent: [] })
  const parse = (text) => {
    if (text == null) return { missing: true }
    try {
      const v = JSON.parse(text)
      return v && typeof v === "object" && Array.isArray(v.pending) ? { value: { next: 1, sent: [], ...v } } : { bad: true }
    } catch {
      return { bad: true }
    }
  }
  const main = parse(mainText)
  if (main.value) return { queue: main.value, problem: "" }
  const bak = parse(backupText)
  if (main.missing) return { queue: bak.value || fresh(), problem: "" }
  if (bak.value) return { queue: bak.value, problem: "The saved sales file was damaged; the last good copy was used." }
  return { queue: fresh(), problem: "The saved sales file is damaged and could not be read. It was kept aside (offline-sales.json.damaged); call the shop's support." }
}

module.exports = { pickBatch, readQueue }
