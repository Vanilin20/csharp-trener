// Тримає апку на пристрої, щоб працювала без інтернету, і показує нагадування.
const FILES = {/*FILES*/}, VERSION = '/*VERSION*/', CACHE = 'trener-' + VERSION;
const at = f => new URL(f, registration.scope).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), olds = (await caches.keys()).filter(k => /^trener-[0-9a-f]+$/.test(k) && k !== CACHE);
  await Promise.all(Object.entries(FILES).map(async ([f, hash]) => {
    for (const k of olds) { const c = await caches.open(k), m = await c.match('/files'); if (m && (await m.json())[f] === hash) { const r = await c.match(at(f)); if (r) return cache.put(at(f), r); } }
    const r = await fetch(at(f), { cache: 'no-cache' }); if (!r.ok) throw new Error(f); await cache.put(at(f), r);
  }));
  await cache.put('/files', new Response(JSON.stringify(FILES)));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^trener-[0-9a-f]+$/.test(k) && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  const u = new URL(e.request.url); u.search = ''; u.hash = '';
  e.respondWith(caches.open(CACHE).then(c => c.match(u.href.endsWith('/') ? at('index.html') : u.href)).then(r => r || fetch(e.request)));
});

const texts = ['Сьогодні ще жодної задачі. Одної вистачить.', 'Стрік чекає на сьогоднішню задачу.', 'Є 15 хвилин? Саме на одну задачу.', 'День ще не зараховано. Задача вже відкрита.'];
self.addEventListener('push', e => e.waitUntil((async () => {
  const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let last = ''; try { last = await (await (await caches.open('trener-state')).match('/last-day')).text(); } catch { }
  const body = last === today ? 'Сьогодні вже зараховано. Гарна робота.' : texts[(d.getDate() + d.getHours()) % texts.length];
  await registration.showNotification('Тренажер C#', { body, icon: at('icon-192.png'), badge: at('badge.png'), tag: 'daily', renotify: true });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : clients.openWindow(registration.scope))); });
