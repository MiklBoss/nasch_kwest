const CACHE = 'familyquest-expedition-4';
const SHELL = ['./', './index.html', './expedition.css', './language.js', './world-art.js', './hero-fit.js', './wardrobe.js', './heroes/hero-layers.json', './adventure.js', './purchase-ui.js', './config.js', './demo.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './fonts/nunito-cyrillic-wght-normal.woff2', './fonts/nunito-latin-wght-normal.woff2',
  './fonts/alegreya-cyrillic-700-normal.woff2', './fonts/alegreya-latin-700-normal.woff2',
  './fonts/alegreya-cyrillic-800-normal.woff2', './fonts/alegreya-latin-800-normal.woff2',
  './portraits/a.webp', './portraits/s.webp', './portraits/m.webp', './portraits/p.webp',
  './heroes/a.webp', './heroes/s.webp', './heroes/m.webp', './heroes/p.webp'];
const WARDROBE = ['a', 's', 'm', 'p'].flatMap(profile =>
  ['scout', 'mage', 'builder', 'keeper'].flatMap(role =>
    [`./heroes/${profile}-${role}.webp`, `./heroes/${profile}-${role}-coat.webp`, ...(role === 'builder' ? [] : [`./heroes/${profile}-${role}-cloak.webp`])]));
// Оболонка обов'язкова; рисунки гардероба кешуються по одному, щоб відсутній файл не зривав встановлення.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(SHELL);
    await Promise.all(WARDROBE.map(url => cache.add(url).catch(() => {})));
  }));
});
// Видаляються лише старі кеші оболонки цієї гри. Налаштування, комплекти гардероба
// та черга записів живуть у localStorage / sessionStorage і оновлення їх не чіпає.
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith('familyquest-family-') || key.startsWith('familyquest-expedition-')) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
// Cache only the listed static files under this service worker's scope.
const staticUrls = new Set([...SHELL, ...WARDROBE].map(path => new URL(path, self.registration.scope).href));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isAppPage = request.mode === 'navigate' &&
    [new URL('./', self.registration.scope).pathname, new URL('./index.html', self.registration.scope).pathname].includes(url.pathname) &&
    url.origin === self.location.origin;
  if (!isAppPage && !staticUrls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && !isAppPage) await cache.put(request, response.clone());
      return response;
    } catch {
      return (await cache.match(isAppPage ? './index.html' : request)) || Response.error();
    }
  })());
});

self.addEventListener('push', event => {
  let data;
  try { data = event.data?.json(); } catch {}
  const id = typeof data?.id === 'string' && /^[a-zA-Z0-9-]{8,80}$/.test(data.id) ? data.id : '';
  event.waitUntil(self.registration.showNotification(data?.title || 'Сімейна гра', {
    body: data?.body || 'Новий запит на покупку.',
    icon: new URL('./icon-192.png', self.registration.scope).href,
    tag: 'family-purchase-' + id,
    data: { id }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL('./index.html', self.registration.scope);
  url.searchParams.set('view','shop');
  if (event.notification.data?.id) url.searchParams.set('purchase',event.notification.data.id);
  // Open a separate view so an existing game with unsaved inputs stays available.
  event.waitUntil(self.clients.openWindow(url.href));
});
