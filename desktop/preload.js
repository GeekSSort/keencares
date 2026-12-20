// The only bridge between a page and the computer.
//   - the till inside the app (kc://app/): its state (online, update, a refusal), the cash drawer, the printer's
//     state, the back office and settings. Its calls to the shop need nothing here: kc://app/admin/... is answered
//     by main.js itself (lib/protocol.js).
//   - the admin on the server (the back office): told it runs in the desktop app, and may open the cash drawer and
//     read the receipt printer's state.
//   - the pages that ship with the app (setup, offline, the old offline till) read and save the settings.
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
  })
} else {
  contextBridge.exposeInMainWorld("kcDesktop", desktop)
}
