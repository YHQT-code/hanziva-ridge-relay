const scope = new URL(self.registration.scope);
// Bump the version whenever the HTML or any listed asset changes.
const version = '5';
const cachePrefix = `ridge-relay-pwa:${scope.pathname}:`;
const cacheName = `${cachePrefix}${version}`;
const indexUrl = new URL('index.html', scope).href;
const offlinePath = `./__ridge_offline__/${version}/`;
const gameAssets = ['styles.css', 'src/app.mjs', 'src/puzzle.mjs', 'src/card.mjs', 'src/locale.mjs', 'src/qr.mjs'];
const installAssets = ['pwa.js', 'manifest.webmanifest', 'assets/icon-192.png', 'assets/icon-512.png'];
const offlineAssets = new Map(gameAssets.map((path) => [
  new URL(`${offlinePath}${path}`, scope).href,
  new URL(path, scope).href,
]));
const installUrls = new Set(installAssets.map((path) => new URL(path, scope).href));
const routes = new Set([scope.pathname, new URL(indexUrl).pathname]);

self.addEventListener('install', (event) => {
  const urls = [indexUrl, ...offlineAssets.values(), ...installUrls];
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(
    urls.map((url) => new Request(url, { cache: 'reload' })),
  )));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names
    .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
    .map((name) => caches.delete(name)))));
});

async function cached(url) {
  return (await caches.open(cacheName)).match(url);
}

async function offlineAsset(url) {
  const asset = await cached(url);
  if (!asset) return Response.error();

  // Drop the cached response URL so module imports resolve within the versioned path.
  const headers = new Headers();
  const contentType = asset.headers.get('Content-Type');
  if (contentType) headers.set('Content-Type', contentType);
  return new Response(asset.body, { headers });
}

async function offlinePage() {
  const snapshot = await cached(indexUrl);
  if (!snapshot) return Response.error();

  // Only the offline document points to this immutable set of modules. Even if
  // the network returns mid-load, the offline page cannot mix app versions.
  const html = (await snapshot.text())
    .replace('href="./styles.css"', `href="${offlinePath}styles.css"`)
    .replace('src="./src/app.mjs"', `src="${offlinePath}src/app.mjs"`);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function networkFirst(request, fallback) {
  try {
    const response = await fetch(request);
    if (response.status < 500) return response;
  } catch {
    // A dropped connection has no network response.
  }
  return (await fallback()) ?? Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin) return;

  if (request.mode === 'navigate' && routes.has(url.pathname)) {
    event.respondWith(networkFirst(request, offlinePage));
  } else if (offlineAssets.has(url.href)) {
    event.respondWith(offlineAsset(offlineAssets.get(url.href)));
  } else if (installUrls.has(url.href)) {
    event.respondWith(networkFirst(request, () => cached(url.href)));
  }
});
