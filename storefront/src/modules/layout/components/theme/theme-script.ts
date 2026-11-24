/**
 * Runs in <head> before first paint so a dark-mode shopper never sees a white flash.
 * Saved choice wins; otherwise follow the device.
 */
export const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem("kc-theme");var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;var e=document.documentElement;if(d){e.classList.add("dark");e.dataset.mode="dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#0A110D")}}catch(_){}})()`
