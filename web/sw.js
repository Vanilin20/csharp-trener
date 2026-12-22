// Тримає апку на пристрої, щоб працювала без інтернету, і показує нагадування.
import { remind } from './remind.js';
const FILES = __FILES__, CACHE = 'trener-' + __VERSION__; // підставляє tools/build.mjs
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
// Консоль: програма питає рядок і стоїть, доки сторінка його не надішле.
const asks = new Map();
const reply = v => new Response(v === undefined ? null : JSON.stringify(v), { status: v === undefined ? 204 : 200, headers: { 'x-line': '1', 'cache-control': 'no-store' } });
function read(id) {
  if (id === 'ping') return reply('pong'); const a = asks.get(id); if (a && 'line' in a) { asks.delete(id); return reply(a.line); }
  return new Promise(ok => { const me = { go: v => { clearTimeout(t); asks.delete(id); ok(reply(v)); } }, t = setTimeout(() => { asks.delete(id); ok(reply()); }, 20000); asks.set(id, me); });
}
self.addEventListener('message', e => {
  if (e.data === 'go') return skipWaiting(); if (!e.data?.read) return;
  const a = asks.get(e.data.read); if (a?.go) a.go(e.data.line); else asks.set(e.data.read, { line: e.data.line });
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  const u = new URL(e.request.url); if (u.pathname.endsWith('/__read')) return e.respondWith(read(u.searchParams.get('id'))); u.search = ''; u.hash = '';
  e.respondWith(caches.open(CACHE).then(c => c.match(u.href.endsWith('/') ? at('index.html') : u.href)).then(r => r || fetch(e.request)));
});

// Нагадування приходить порожнім, а що показати, вирішує сам пристрій.
self.addEventListener('push', e => e.waitUntil((async () => {
  let last = '', streak = 0; try { const c = await caches.open('trener-state'); last = await (await c.match('/last-day')).text(); streak = +await (await c.match('/streak')).text() || 0; } catch { }
  const { mood, title, body } = remind(new Date(), last, streak);
  await registration.showNotification(title, { body, icon: at(`im/n-${mood}-i.webp`), image: at(`im/n-${mood}.webp`), badge: at('badge.png'), tag: 'daily', renotify: true, lang: 'uk', vibrate: mood === 'night' ? [60, 60, 60, 60, 220] : [60, 80, 120], actions: mood === 'proud' && !title.startsWith('Сьогодні') ? [] : [{ action: 'go', title: 'Виконати задачу' }] });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = at('') + (e.action === 'go' ? '#/today' : '');
  e.waitUntil(clients.matchAll({ type: 'window' }).then(async ([w]) => { if (!w) return clients.openWindow(url); await w.focus(); if (e.action === 'go') w.postMessage('today'); }));
});
