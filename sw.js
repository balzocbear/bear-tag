// Service worker Bear Tag : app utilisable hors ligne.
// - app shell (même origine) : stale-while-revalidate
// - ressources externes (Google Fonts, MediaPipe) : network-first + cache runtime
// - photos : JAMAIS mises en cache (blob:/data: ignorés, et seuls les fichiers de l'app sont stockés)

const VERSION = 'v5';
const SHELL_CACHE = `babatag-shell-${VERSION}`;
const RUNTIME_CACHE = `babatag-runtime-${VERSION}`;

const SHELL = [
  './',
  'index.html',
  'css/app.css?v=4',
  'js/app.js',
  'js/labels.js',
  'js/bars.js',
  'js/faces.js',
  'js/mascot.js',
  'js/live.js',
  'js/stickers.js',
  'manifest.webmanifest',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/favicon.svg',
];
// logos des bars : facultatifs (fournis plus tard), absents = ignorés
const LOGOS = ['baba', 'goodfellas', 'oppa', 'tomcats', 'thepimp', 'onlyfuns', 'soi6', 'bts']
  .map((id) => `assets/logos/${id}.png`);

const scopeURL = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // un fichier manquant ne doit pas bloquer l'installation
    await Promise.all(SHELL.concat(LOGOS).map(async (p) => {
      try {
        const res = await fetch(scopeURL(p), { cache: 'no-cache' });
        if (res.ok) await cache.put(scopeURL(p), res);
      } catch (e) { /* ignoré */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((k) => k.startsWith('babatag-') && k !== SHELL_CACHE && k !== RUNTIME_CACHE)
      .map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// fichier de l'app qu'on a le droit de mettre en cache (même origine, dans le scope)
function isAppFile(url) {
  const scope = self.registration.scope;
  if (!url.href.startsWith(scope)) return false;
  const path = url.pathname.slice(new URL(scope).pathname.length);
  if (path === '' || path === 'index.html' || path === 'manifest.webmanifest') return true;
  return /^(css\/[^/]+\.css|js\/[^/]+\.js|assets\/(icons|logos|stickers)\/[^/]+\.(png|svg|webp|json))$/.test(path);
}

async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(SHELL_CACHE);
  // la navigation (y compris ?query) retombe sur index.html
  const key = request.mode === 'navigate' ? scopeURL('index.html') : request;
  const cached = await cache.match(key, { ignoreSearch: request.mode === 'navigate' });
  const network = fetch(request).then((res) => {
    if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
    return res;
  }).catch(() => null);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  const res = await network;
  return res || new Response('Offline', { status: 503, statusText: 'Offline' });
}

async function networkFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  try {
    const res = await fetch(request);
    // réponses opaques (no-cors) acceptées pour les polices / CDN
    if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone());
    return res;
  } catch (e) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw e;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return; // blob:, data: (photos)

  if (url.origin !== self.location.origin) {
    event.respondWith(networkFirst(request));
    return;
  }
  if (request.mode === 'navigate' || isAppFile(url)) {
    event.respondWith(staleWhileRevalidate(event, request));
  }
  // tout le reste de la même origine : réseau direct, rien en cache
});
