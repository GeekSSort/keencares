// run: node printer.check.js
const assert = require("node:assert")
const { DRAWER_PULSE, networkAddress, printerHealth } = require("./printer")

// the drawer pulse: reset, then pin 2 and pin 5 (ESC p 0 / ESC p 1)
assert.deepStrictEqual([...DRAWER_PULSE], [0x1b, 0x40, 0x1b, 0x70, 0x00, 0x19, 0xfa, 0x1b, 0x70, 0x01, 0x19, 0xfa])

// a network printer is an address; an installed printer is a name
assert.deepStrictEqual(networkAddress("192.168.1.50"), { host: "192.168.1.50", port: 9100 })
assert.deepStrictEqual(networkAddress("tcp://192.168.1.50:9101"), { host: "192.168.1.50", port: 9101 })
assert.deepStrictEqual(networkAddress("xp58.local:9100"), { host: "xp58.local", port: 9100 })
assert.strictEqual(networkAddress("EPSON TM-T20"), null)
assert.strictEqual(networkAddress("XP-80C"), null)
assert.strictEqual(networkAddress(""), null)

// macOS and Linux: CUPS's state
const cups = (o) => printerHealth({ name: "xp80", options: o }, "darwin").state
assert.strictEqual(cups({ "printer-state": "3", "printer-state-reasons": "none" }), "ready")
assert.strictEqual(cups({ "printer-state": "3", "printer-state-reasons": "media-empty-error" }), "attention")
assert.strictEqual(cups({ "printer-state": "3", "printer-state-reasons": "offline-report" }), "offline")
assert.strictEqual(cups({ "printer-state": "5" }), "attention")
assert.strictEqual(cups({ "printer-state": "4" }), "busy")
assert.strictEqual(printerHealth(undefined, "darwin").state, "offline")

// Windows: the Win32_Printer row
const win = (row) => printerHealth({ name: "XP-80C" }, "win32", row).state
assert.strictEqual(win({ PrinterStatus: 3, DetectedErrorState: 2 }), "ready")
assert.strictEqual(win({ PrinterStatus: 3, DetectedErrorState: 4 }), "attention")
assert.strictEqual(win({ PrinterStatus: 7 }), "offline")
assert.strictEqual(win({ WorkOffline: true, PrinterStatus: 3 }), "offline")
assert.strictEqual(win(undefined), "unknown")

console.log("printer checks passed")
