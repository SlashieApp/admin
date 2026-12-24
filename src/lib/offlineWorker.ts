/**
 * Starts what says "You are offline" (`public/sw.js`), in the installed app
 * only: a browser has a page of its own for that, and an app has none.
 */
export function startOfflineWorker() {
  if (!window.matchMedia('(display-mode: standalone)').matches) return
  // Not there on an address without https.
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    // Everything else works without it.
    .catch(() => {})
}
