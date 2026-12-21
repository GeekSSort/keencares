// The receipt printer beyond printing a page (taken from SortPi's desktop till, electron/print.mjs and printer-health.mjs):
//   - the cash drawer: a drawer plugged into the receipt printer opens when the printer is sent a short pulse (ESC/POS "ESC p").
//     The pulse goes raw, past the printer's driver: through the spooler on Windows, through CUPS on macOS and Linux, or straight
//     to a network printer's port 9100.
//   - the printer's state: what the computer's own printer list says (ready, offline, out of paper, paused), read every 20 seconds
//     by the till. Read-only: nothing is printed and nothing is changed.
const { spawn } = require("node:child_process")
const fs = require("node:fs")
const net = require("node:net")
const os = require("node:os")
const path = require("node:path")

// ESC @ (reset), then a pulse on both drawer pins (one of the two is wired, depending on the drawer): 25 x 2 ms on, 250 x 2 ms off
const DRAWER_PULSE = Buffer.from([0x1b, 0x40, 0x1b, 0x70, 0x00, 0x19, 0xfa, 0x1b, 0x70, 0x01, 0x19, 0xfa])
const TIMEOUT_MS = 5000

/** "192.168.1.50", "192.168.1.50:9100", "printer.local:9100" -> { host, port }; anything else (a printer's name) -> null. */
function networkAddress(text) {
  const t = String(text || "").trim().replace(/^tcp:\/\//, "")
  if (!/^([\w-]+(\.[\w-]+)+(:\d{1,5})?|[\w.-]+:\d{1,5})$/.test(t)) return null
  const at = t.lastIndexOf(":")
  const port = at > 0 ? Number(t.slice(at + 1)) : 9100
  return port >= 1 && port <= 65535 ? { host: at > 0 ? t.slice(0, at) : t, port } : null
}

function overNetwork({ host, port }, data) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port })
    let settled = false
    const finish = (error) => { if (settled) return; settled = true; socket.destroy(); error ? reject(error) : resolve() }
    socket.setTimeout(TIMEOUT_MS, () => finish(new Error(`The printer at ${host}:${port} did not answer.`)))
    socket.once("error", (e) => finish(new Error(`The printer at ${host}:${port} cannot be reached: ${e.message}`)))
    socket.once("close", () => finish())
    socket.once("connect", () => socket.end(data, () => setTimeout(() => finish(), 800)))
  })
}

function run(command, args, input, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, env: env ? { ...process.env, ...env } : process.env })
    let said = ""
    child.stdout.on("data", (d) => { said += d })
    child.stderr.on("data", (d) => { said += d })
    const timer = setTimeout(() => { child.kill(); reject(new Error(`${command} took too long.`)) }, 15000)
    child.once("error", (e) => { clearTimeout(timer); reject(new Error(e.code === "ENOENT" ? `${command} is not on this computer.` : e.message)) })
    child.once("close", (code) => { clearTimeout(timer); code === 0 ? resolve(said.trim()) : reject(new Error(said.trim().split(/\r?\n/)[0] || `${command} ended with ${code}.`)) })
    if (input) child.stdin.end(input); else child.stdin.end()
  })
}

// Windows: raw bytes to an installed printer through the spooler, with the system's own winspool calls, from PowerShell (on every Windows)
const RAW_PRINTER = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Runtime.InteropServices;
public class KcRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFO { [MarshalAs(UnmanagedType.LPWStr)] public string pDocName; [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile; [MarshalAs(UnmanagedType.LPWStr)] public string pDataType; }
  [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool OpenPrinter(string name, out IntPtr handle, IntPtr defaults);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool ClosePrinter(IntPtr handle);
  [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)] static extern int StartDocPrinter(IntPtr handle, int level, [In] DOCINFO info);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndDocPrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool StartPagePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndPagePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool WritePrinter(IntPtr handle, byte[] bytes, int count, out int written);
  public static string Send(string printer, string file) {
    byte[] bytes = File.ReadAllBytes(file);
    IntPtr handle;
    if (!OpenPrinter(printer, out handle, IntPtr.Zero)) return "Windows has no printer called \"" + printer + "\".";
    try {
      DOCINFO info = new DOCINFO(); info.pDocName = "KeenCares cash drawer"; info.pDataType = "RAW";
      if (StartDocPrinter(handle, 1, info) == 0) return "The printer refused the job.";
      int written = 0;
      bool ok = StartPagePrinter(handle) && WritePrinter(handle, bytes, bytes.Length, out written) && written == bytes.Length;
      EndPagePrinter(handle); EndDocPrinter(handle);
      return ok ? "" : "The printer did not take the whole job.";
    } finally { ClosePrinter(handle); }
  }
}
"@
$problem = [KcRawPrinter]::Send($env:KC_PRINTER, $env:KC_PRINT_FILE)
if ($problem) { [Console]::Error.WriteLine($problem); exit 1 }
`

async function spooler(name, data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-print-"))
  try {
    const file = path.join(dir, "job.bin")
    const script = path.join(dir, "raw.ps1")
    fs.writeFileSync(file, data)
    fs.writeFileSync(script, RAW_PRINTER)
    await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script], null, { KC_PRINTER: name, KC_PRINT_FILE: file })
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

// one job at a time per printer: many network printers take one connection and drop a second without a word
const queues = new Map()
/** Raw bytes to a network address or an installed printer's name. */
function sendRaw(target, data) {
  const key = String(target || "").trim()
  if (!key) return Promise.reject(new Error("Choose the receipt printer in this app's Settings first (KeenCares menu > Settings)."))
  const address = networkAddress(key)
  const job = () => (address ? overNetwork(address, data) : process.platform === "win32" ? spooler(key, data) : run("lp", ["-d", key, "-o", "raw"], data))
  const next = (queues.get(key) || Promise.resolve()).catch(() => {}).then(job)
  queues.set(key, next.catch(() => {}))
  return next
}

const result = (state, text, name = "") => ({ state, text, name })

/**
 * What the computer says about one installed printer, in a word and a sentence. `printer` is Electron's entry (macOS and Linux read
 * CUPS's state from its options); on Windows `row` is the printer's Win32_Printer row. Only what the computer reports as ready is ready.
 */
function printerHealth(printer, platform, row) {
  if (!printer) return result("offline", "The receipt printer is not connected (or was removed from this computer).")
  const name = printer.displayName || printer.name
  if (platform === "win32") {
    if (!row) return result("unknown", "Windows did not say how the printer is.", name)
    const error = Number(row.DetectedErrorState), status = Number(row.PrinterStatus)
    if (row.WorkOffline === true || status === 7 || error === 9) return result("offline", "The printer is offline: switch it on and check its cable.", name)
    const issues = { 3: "Paper is running low.", 4: "Load paper into the printer.", 7: "Close the printer's cover.", 8: "Clear the paper jam.", 10: "The printer needs service." }
    if (issues[error]) return result("attention", issues[error], name)
    if (status === 6) return result("attention", "The printer is paused: resume it in Windows' printer settings.", name)
    if (status === 4 || status === 5) return result("busy", "The printer is printing.", name)
    if (status === 3) return result("ready", "The printer is ready.", name)
    return result("unknown", "The printer is installed, but Windows has not said it is ready.", name)
  }
  const o = printer.options || {}
  const reasons = String(o["printer-state-reasons"] || "").toLowerCase()
  if (/offline|unreachable|timed-out|not-connected/.test(reasons)) return result("offline", "The printer is offline: switch it on and check its cable.", name)
  if (/media-empty|media-needed/.test(reasons)) return result("attention", "Load paper into the printer.", name)
  if (/media-jam/.test(reasons)) return result("attention", "Clear the paper jam.", name)
  if (/door-open|cover-open/.test(reasons)) return result("attention", "Close the printer's cover.", name)
  if (/paused|stopped/.test(reasons) || String(o["printer-state"]) === "5" || String(o["printer-is-accepting-jobs"]) === "false") return result("attention", "The printer is paused: resume it in the computer's printer settings.", name)
  if (String(o["printer-state"]) === "4") return result("busy", "The printer is printing.", name)
  if (String(o["printer-state"]) === "3") return result("ready", "The printer is ready.", name)
  return result("unknown", "The printer is installed; the computer has not said it is ready.", name)
}

/** The receipt printer's state now. `list` is the window's getPrintersAsync. */
async function receiptPrinterHealth(name, drawerAddress, list) {
  const address = networkAddress(drawerAddress)
  if (!name && address) {
    const up = await overNetwork(address, Buffer.alloc(0)).then(() => true, () => false)
    return up ? result("ready", "The network printer answers. Paper is not reported.", drawerAddress) : result("offline", "The network printer did not answer: check its power and network.", drawerAddress)
  }
  if (!name) return result("none", "No receipt printer is chosen in this app's Settings.")
  const printers = await list().catch(() => [])
  const printer = printers.find((p) => p.name === name)
  if (process.platform !== "win32" || !printer) return printerHealth(printer, process.platform)
  const out = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Get-CimInstance Win32_Printer | Select-Object Name,PrinterStatus,DetectedErrorState,WorkOffline | ConvertTo-Json -Compress"]).catch(() => "")
  let rows = []
  try { const parsed = out ? JSON.parse(out) : []; rows = Array.isArray(parsed) ? parsed : [parsed] } catch { rows = [] }
  return printerHealth(printer, "win32", rows.find((r) => r.Name === name))
}

module.exports = { DRAWER_PULSE, networkAddress, printerHealth, receiptPrinterHealth, sendRaw }
