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

// Шарпик нагадує по-своєму: удень спокійно, під вечір ниє, перед ніччю драматизує. Саму задачу не видає.
const TEXTS = {
  day: [['Шарпик тримає наклейку', 'Забереш після задачі. Одної вистачить.'], ['Є хвилин п\'ятнадцять?', 'Саме на одну задачу. Шарпик почекає.'], ['Шарпик поправив окуляри', 'Він готовий дивитися, як ти пишеш код.'], ['Нова наклейка вже тут', 'Не вистачає тільки твого коду.']],
  evening: [['Шарпик сидить на клавіатурі', 'І не злізе, доки не буде задачі.'], ['Ти ж не забудеш про мене?', 'Шарпик дивиться крізь окуляри. Дуже уважно.'], ['Наклейка сумує', 'Шарпик уже придумав, куди її приклеїти.'], ['Шарпик нічого не каже', 'Просто сидить біля ноутбука й чекає.']],
  night: [['Шарпик зняв окуляри', n => `Він не хоче бачити, як згорить ${n}.`], ['Це кінець?', n => `${n} поспіль. Ще можна врятувати однією задачею.`], ['Шарпик пише заповіт', n => `Там ${n} поспіль і одна неприклеєна наклейка.`], ['Останній шанс на сьогодні', n => `${n} поспіль висять на одному кігті.`]],
  fresh: [['Шарпик ще не спить', 'Одна задача, і почнеться твоя серія.'], ['Кришка майже порожня', 'Шарпик просить хоч одну наклейку перед сном.']],
};
const days = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дні' : 'днів'}`;
const dayOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** last: день останньої задачі, streak: скільки їх поспіль було того дня. */
function remind(now, last, streak) {
  if (last === dayOf(now)) return ['Шарпик задоволений', 'На сьогодні готово. До завтра.'];
  const alive = last === dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12)) ? streak : 0, h = now.getHours(), l = h < 5 || h >= 20 ? alive > 1 ? TEXTS.night : TEXTS.fresh : h < 15 ? TEXTS.day : TEXTS.evening;
  const [title, body] = l[now.getDate() % l.length]; return [title, typeof body === 'function' ? body(days(alive)) : body];
}
self.addEventListener('push', e => e.waitUntil((async () => {
  let last = '', streak = 0; try { const c = await caches.open('trener-state'); last = await (await c.match('/last-day')).text(); streak = +await (await c.match('/streak')).text() || 0; } catch { }
  const [title, body] = remind(new Date(), last, streak);
  await registration.showNotification(title, { body, icon: at('im/note.png'), badge: at('badge.png'), tag: 'daily', renotify: true, lang: 'uk' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : clients.openWindow(registration.scope))); });
