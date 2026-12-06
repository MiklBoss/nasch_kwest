const CACHE = 'familyquest-family-11';
const SHELL = ['./', './index.html', './adventure.css', './game.css', './hero-art.js', './adventure.js', './config.js', './demo.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './portraits/a.webp', './portraits/s.webp', './portraits/m.webp', './portraits/p.webp',
  './heroes/a.webp', './heroes/s.webp', './heroes/m.webp', './heroes/p.webp'];
const WARDROBE = ['a', 's', 'm', 'p'].flatMap(profile =>
  ['scout', 'mage', 'builder', 'keeper'].flatMap(role =>
    [`./heroes/${profile}-${role}.webp`, `./heroes/${profile}-${role}-coat.webp`]));
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...SHELL, ...WARDROBE]))); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('familyquest-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
// API calls always reach the server. Never cache personal data or replay mutations.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
    return response;
  }).catch(async () => (await caches.match(event.request)) || (event.request.mode === 'navigate' ? await caches.match('./index.html') : Response.error())));
});
