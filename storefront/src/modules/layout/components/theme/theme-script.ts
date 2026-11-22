/**
 * Runs in <head> before first paint. The shop is light mode only (the owner dropped dark mode): it ignores the device setting,
 * forgets a dark choice saved earlier, and makes sure <html> never carries the "dark" class.
 */
export const THEME_SCRIPT = `(function(){try{localStorage.removeItem("kc-theme")}catch(_){}var e=document.documentElement;e.classList.remove("dark");e.dataset.mode="light"})()`
