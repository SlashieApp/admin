/*
 * For the installed panel only (`src/lib/offlineWorker.ts`). It does one
 * thing: a page that cannot be opened without a connection says so, and offers
 * to try again.
 *
 * It keeps nothing. No page, no answer from the API and nothing anyone typed is
 * ever stored on the phone, so there is no `caches` in here, and there may not be.
 * The one page it can show is written out below.
 */

const OFFLINE_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fafafa">
<title>You are offline · Slashie Admin</title>
<style>
  body {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 20px;
    box-sizing: border-box;
    min-height: 100vh;
    min-height: 100dvh;
    margin: 0;
    padding: 24px;
    background: #fafafa;
    color: #0c1310;
    font: 400 16px/1.5 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    text-align: center;
  }
  h1 { margin: 0; font-size: 24px; font-weight: 500; line-height: 1.25; }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 22px;
    border-radius: 999px;
    background: #0c1310;
    color: #fff;
    font-weight: 500;
    text-decoration: none;
  }
  a:focus-visible { outline: 2px solid #00915a; outline-offset: 3px; }
</style>
</head>
<body>
<h1>You are offline</h1>
<a href="">Try again</a>
</body>
</html>
`

// There is nothing stored that an older one could still need, so a new one
// takes over at once.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)

// Only a page that is opened. All the rest goes to the network as if this were
// not here: what the panel asks the API, its scripts and its pictures.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return
  event.respondWith(fetch(event.request).catch(offlinePage))
})

/** The empty link in it opens the address that was asked for. */
function offlinePage() {
  return new Response(OFFLINE_PAGE, {
    status: 503,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}
