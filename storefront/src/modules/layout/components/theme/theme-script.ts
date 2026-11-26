/**
 * Runs in <head> before first paint so a shopper who chose dark mode never sees a white flash.
 * The default is LIGHT, whatever the device says (the owner's choice, #278). The saved choice in `localStorage["kc-theme"]` is
 * "dark", "light" or "device" (follow the device, which the phone menu's "Use device setting" switch turns on); nothing saved = light.
 */
export const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem("kc-theme");var d=s==="dark"||(s==="device"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;if(d){e.classList.add("dark");e.dataset.mode="dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#0A110D")}}catch(_){}})()`
