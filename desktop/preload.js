// The only bridge between a page and the computer. The admin page (served by the shop's server) is told just
// that it runs inside the desktop app. The two pages that ship with the app (setup, offline) may read and save
// the settings; main.js checks that those calls really come from a local page.
const { contextBridge, ipcRenderer } = require("electron")

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("kcSetup", {
    get: () => ipcRenderer.invoke("settings:get"),
    save: (input) => ipcRenderer.invoke("settings:save", input),
    retry: () => ipcRenderer.invoke("app:retry"),
    settings: () => ipcRenderer.invoke("app:settings"),
  })
  // the offline till page
  contextBridge.exposeInMainWorld("kcTill", {
    load: () => ipcRenderer.invoke("till:load"),
    sell: (sale) => ipcRenderer.invoke("till:sell", sale),
    reprint: (receiptNo) => ipcRenderer.invoke("till:reprint", receiptNo),
    online: () => ipcRenderer.invoke("till:online"),
    onStatus: (fn) => ipcRenderer.on("till:status", (_e, status) => fn(status)),
  })
} else {
  contextBridge.exposeInMainWorld("kcDesktop", { isDesktop: true })
}
