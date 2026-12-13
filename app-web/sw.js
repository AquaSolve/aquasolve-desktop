/**
 * AquaSolve web office — service worker.
 *
 * Job: make a RETURN visit work with no internet. The first visit (online)
 * caches the app shell (HTML + JS/CSS bundles + icons) as it loads; later
 * visits serve that shell from cache even fully offline. The app itself is
 * local-first (AsyncStorage/localStorage + offline queue), so once the
 * shell renders, the office data is already on the device.
 *
 * Rules:
 * - Only same-origin GET requests are handled. Cross-origin traffic
 *   (Supabase auth/data, etc.) is NEVER intercepted or cached — business
 *   data always goes live and syncs through the app's own queue.
 * - Navigations: network-first, falling back to the cached shell.
 * - Static assets (hashed bundles, icons, images): cache-first with a
 *   background refresh (bundle filenames are content-hashed by Metro, so
 *   a cached copy can never be a stale version of the same URL).
 *
 * Bump CACHE_VERSION when the shell's caching strategy changes; old
 * caches are deleted on activate.
 */
const CACHE_VERSION = 'v4';
const CACHE_NAME = `aquasolve-shell-${CACHE_VERSION}`;

// The minimal shell needed to boot offline before anything else has been
// fetched. Everything else is cached at runtime as the app loads it.
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

// The JS bundle filenames are content-hashed at build time, so they can't
// be listed here. Instead, at install time the worker discovers the full
// app shell by itself:
//   1. read index.html and take every asset it references (Metro runtime,
//      common bundle, entry bundle);
//   2. read those bundles and extract the async route-chunk map Metro
//      embeds in the entry bundle ("/_expo/static/js/web/<route>-<hash>.js")
//      plus any bundled asset URLs ("/assets/...").
// Precaching the whole shell (~a few MB) is deliberate: this is a
// local-first office app, so after ONE online visit every screen must
// open offline — including the boot-critical root-layout and login
// chunks, which the browser may fetch before the worker takes control
// of the first page and which runtime caching alone would miss.
async function getShellUrls() {
  const urls = new Set(PRECACHE_URLS);
  try {
    const res = await fetch('/index.html', { cache: 'no-cache' });
    if (res.ok) {
      const html = await res.text();
      const pattern = /(?:src|href)="(\/[^"]+)"/g;
      let match;
      while ((match = pattern.exec(html)) !== null) {
        urls.add(match[1]);
      }
    }
  } catch {
    /* Installed while offline: the static precache still applies. */
  }

  const scriptUrls = [...urls].filter((u) => u.endsWith('.js'));
  const assetPattern = /"(\/(?:_expo|assets)\/[^"]+?\.(?:js|png|jpe?g|gif|svg|webp|woff2?|ttf))"/g;
  for (const scriptUrl of scriptUrls) {
    try {
      const res = await fetch(scriptUrl, { cache: 'no-cache' });
      if (!res.ok) continue;
      const text = await res.text();
      let match;
      while ((match = assetPattern.exec(text)) !== null) {
        urls.add(match[1]);
      }
    } catch {
      /* Skip bundles that cannot be read; runtime caching covers the rest. */
    }
  }
  return [...urls];
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    getShellUrls()
      .then((urls) => caches.open(CACHE_NAME).then((cache) =>
        // allSettled: one missing file must not kill the whole install.
        Promise.allSettled(urls.map((url) => cache.add(url))),
      ))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('aquasolve-shell-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only GET, only same-origin. Everything else (Supabase API, POSTs,
  // auth) passes straight through to the network untouched.
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Page loads: fresh shell when online, cached shell when not.
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            Response.error()
          );
        }),
    );
    return;
  }

  // Static assets: cache-first, refresh in the background.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);
      return cached || (await network) || Response.error();
    }),
  );
});
