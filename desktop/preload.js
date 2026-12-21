// The only bridge between a page and the computer.
//   - the till inside the app (kc://app/): its state (online, update, a refusal), the cash drawer, the printer's
//     state, the back office and settings. Its calls to the shop need nothing here: kc://app/admin/... is answered
//     by main.js itself (lib/protocol.js).
//   - the admin on the server (the back office): told it runs in the desktop app, and may open the cash drawer and
//     read the receipt printer's state.
//   - the pages that ship with the app (setup, offline, the old offline till, the lock screen) read and save the
//     settings; the lock screen unlocks with a PIN.
//   - the back office gets a small floating pill: back to the till, who is signed in, Lock.
// main.js checks every call's page, so a page cannot ask for more than its own list.
const { contextBridge, ipcRenderer } = require("electron")

const desktop = {
  isDesktop: true,
  openDrawer: () => ipcRenderer.invoke("desktop:drawer"),
  printerStatus: () => ipcRenderer.invoke("desktop:printer"),
}

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("kcSetup", {
    get: () => ipcRenderer.invoke("settings:get"),
    save: (input) => ipcRenderer.invoke("settings:save", input),
    check: (address) => ipcRenderer.invoke("setup:check", address),
    signIn: (input) => ipcRenderer.invoke("setup:signin", input),
    printer: (input) => ipcRenderer.invoke("setup:printer", input),
    testPrint: (input) => ipcRenderer.invoke("setup:test-print", input),
    testDrawer: (input) => ipcRenderer.invoke("setup:test-drawer", input),
    lang: (lang) => ipcRenderer.invoke("setup:lang", lang),
    retry: () => ipcRenderer.invoke("app:retry"),
    settings: () => ipcRenderer.invoke("app:settings"),
    forget: () => ipcRenderer.invoke("app:forget"),
    staffPins: () => ipcRenderer.invoke("app:staff-pins"),
  })
  contextBridge.exposeInMainWorld("kcLock", {
    get: () => ipcRenderer.invoke("lock:get"),
    unlock: (id, pin) => ipcRenderer.invoke("lock:unlock", { id, pin }),
    setOwnPin: (input) => ipcRenderer.invoke("lock:own-pin", input),
    offline: () => ipcRenderer.invoke("lock:offline"),
    lang: (lang) => ipcRenderer.invoke("lock:lang", lang),
    settings: () => ipcRenderer.invoke("lock:settings"),
    onState: (fn) => ipcRenderer.on("lock:state", (_e, s) => fn(s)),
  })
  contextBridge.exposeInMainWorld("kcTill", {
    load: () => ipcRenderer.invoke("till:load"),
    sell: (sale) => ipcRenderer.invoke("till:sell", sale),
    reprint: (receiptNo) => ipcRenderer.invoke("till:reprint", receiptNo),
    online: () => ipcRenderer.invoke("till:online"),
    onStatus: (fn) => ipcRenderer.on("till:status", (_e, status) => fn(status)),
  })
} else if (location.protocol === "kc:") {
  contextBridge.exposeInMainWorld("kcDesktop", {
    ...desktop,
    inApp: true,
    state: () => ipcRenderer.invoke("desktop:state"),
    onState: (fn) => { const h = (_e, s) => fn(s); ipcRenderer.on("desktop:state", h); return () => ipcRenderer.removeListener("desktop:state", h) },
    checkUpdate: () => ipcRenderer.invoke("desktop:update-check"),
    restartToUpdate: () => ipcRenderer.invoke("desktop:update-restart"),
    backOffice: (page) => ipcRenderer.invoke("desktop:back-office", typeof page === "string" ? page : undefined),
    settings: () => ipcRenderer.invoke("desktop:settings"),
    lock: () => ipcRenderer.invoke("desktop:lock"),
    offlineTill: () => ipcRenderer.invoke("desktop:offline"),
    takeCustomerScreen: () => ipcRenderer.invoke("desktop:take-customer"),
  })
} else {
  contextBridge.exposeInMainWorld("kcDesktop", desktop)
  backOfficePill()
}

/**
 * The back office (the admin on the server) has no way back to the app's till but a key, and its own "Log out"
 * means nothing here. A small pill at the top: ← Till, who is signed in, Lock (Log out while nobody has a PIN). Only in the app's main window
 * (desktop:who answers null elsewhere), only on admin pages, never on the sign-in page.
 */
function backOfficePill() {
  const start = async () => {
    const who = await ipcRenderer.invoke("desktop:who").catch(() => null)
    if (!who) return
    const bn = who.lang === "bn"
    const t = (en, b) => (bn ? b : en)
    const k = who.mac ? "⌘" : "Ctrl+"
    const host = document.createElement("div")
    host.id = "kc-desktop-pill"
    host.style.cssText = "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483000"
    const root = host.attachShadow({ mode: "closed" })
    root.innerHTML = `<style>
      .p{display:flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:#0E281A;color:#fff;font:600 12px/1 -apple-system,"Segoe UI","Nirmala UI",system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.18)}
      button{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px}
      button:hover{background:rgba(255,255,255,.12)} button:focus-visible{outline:2px solid #E0FA58;outline-offset:1px}
      .till{background:#E0FA58;color:#0E281A} .till:hover{background:#d2ee45}
      .who{display:flex;align-items:center;gap:6px;padding:0 10px;color:#CFE3D6;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .who i{width:10px;height:10px;border-radius:50%;flex:none}
      .lock{border:1px solid rgba(255,255,255,.28);margin-left:2px} .lock:hover{background:rgba(255,255,255,.16)}
      kbd{font:inherit;opacity:.6}
    </style><div class="p" role="toolbar" aria-label="KeenCares">
      <button class="till" type="button" data-a="till">← ${t("Till", "টিল")} <kbd>${k}1</kbd></button>
      ${who.name ? `<span class="who"></span>` : ""}
      <button class="lock" type="button" data-a="lock" title="${who.pinsOn ? t("Lock the till", "টিল লক করুন") : t("Log out of this computer", "এই কম্পিউটার থেকে লগ আউট")}"><svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>${who.pinsOn ? t("Lock", "লক") : t("Log out", "লগ আউট")} <kbd>${k}L</kbd></button>
    </div>`
    const name = root.querySelector(".who")
    if (name) { const c = document.createElement("i"); c.style.background = /^#[0-9a-f]{6}$/i.test(who.color || "") ? who.color : "#E0FA58"; name.append(c, document.createTextNode(who.name)) }
    root.querySelector("[data-a=till]").addEventListener("click", () => ipcRenderer.invoke("desktop:till"))
    root.querySelector("[data-a=lock]")?.addEventListener("click", () => ipcRenderer.invoke("desktop:lock"))
    const place = () => {
      const show = location.pathname.startsWith("/app") && !/^\/app\/(login|reset-password|invite)/.test(location.pathname)
      if (show && !host.isConnected) document.body.appendChild(host)
      if (!show && host.isConnected) host.remove()
    }
    place()
    setInterval(place, 1000) // the admin changes page without reloading
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start()
}
