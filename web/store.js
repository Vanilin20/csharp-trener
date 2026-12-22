// Уся пам'ять апки: словник записів { ключ: { v, at } }. Новіший запис перемагає, тому два пристрої легко звести докупи.
//   sol:<uuid>   { task, code, at, day }   зарахований код (версії не затираються)
//   draft:<task> текст чернетки            skip:<task> true
//   start        id задачі                 settings { times:[...], tz }
//   sandbox      { code, input }

export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftDay = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d + n, 12)); };

/** Додає чужі записи до своїх. Повертає список ключів, що змінилися. */
export function merge(items, incoming) {
  const changed = [];
  for (const [k, e] of Object.entries(incoming)) {
    const mine = items[k];
    if (mine && mine.at >= e.at) continue;
    items[k] = { v: e.v, at: e.at }; changed.push(k);
  }
  return changed;
}

export function solutions(items) {
  const by = {};
  for (const [k, e] of Object.entries(items)) if (k.startsWith('sol:') && e.v) (by[e.v.task] ||= []).push({ id: k, ...e.v });
  for (const list of Object.values(by)) list.sort((a, b) => a.at - b.at);
  return by;
}

export const solvedDays = items => new Set(Object.entries(items).filter(([k, e]) => k.startsWith('sol:') && e.v).map(([, e]) => e.v.day));

/** Скільки днів поспіль. Сьогоднішній ще не зроблений день стрік не рве. */
export function streak(days, today) {
  let d = days.has(today) ? today : shiftDay(today, -1), n = 0;
  while (days.has(d)) { n++; d = shiftDay(d, -1); }
  return n;
}
export function bestStreak(days) {
  let best = 0;
  for (const d of days) if (!days.has(shiftDay(d, -1))) { let n = 1, x = d; while (days.has(x = shiftDay(x, 1))) n++; best = Math.max(best, n); }
  return best;
}

/** Щоденна задача: перша незроблена від місця старту; потім відкладені; потім те, що лишилося до старту. */
export function daily(order, solved, skipped, startId) {
  const from = Math.max(0, order.indexOf(startId));
  const after = order.slice(from).filter(id => !solved(id));
  return after.find(id => !skipped(id)) ?? after[0] ?? order.slice(0, from).find(id => !solved(id)) ?? null;
}

export class Store {
  constructor(storage, key = 'trener') {
    this.storage = storage; this.key = key; this.listeners = [];
    const saved = JSON.parse(storage.getItem(key) || 'null') || {};
    this.items = saved.items || {}; this.dirty = new Set(saved.dirty || []); this.seq = saved.seq || 0; this.code = saved.code || null;
  }
  save() { this.storage.setItem(this.key, JSON.stringify({ items: this.items, dirty: [...this.dirty], seq: this.seq, code: this.code })); }
  get(k) { return this.items[k]?.v; }
  set(k, v) {
    this.items[k] = { v, at: Math.max(Date.now(), (this.items[k]?.at || 0) + 1) };
    this.dirty.add(k); this.save(); this.emit([k], true);
  }
  accept(incoming) { const c = merge(this.items, incoming); for (const k of c) this.dirty.delete(k); this.save(); if (c.length) this.emit(c, false); return c; }
  on(f) { this.listeners.push(f); }
  emit(keys, local) { for (const f of this.listeners) f(keys, local); }
  addSolution(task, code) {
    const now = new Date();
    const same = Object.entries(this.items).find(([k, e]) => k.startsWith('sol:') && e.v && e.v.task === task && e.v.code === code);
    if (same && same[1].v.day === dayOf(now)) return same[0];
    const id = 'sol:' + crypto.randomUUID();
    this.set(id, { task, code, at: +now, day: dayOf(now) }); return id;
  }
  exportText() { return JSON.stringify({ trener: 1, items: this.items }, null, 1); }
  importText(text) {
    const d = JSON.parse(text); if (!d || d.trener !== 1 || typeof d.items !== 'object') throw new Error('Це не копія тренажера');
    const c = this.accept(d.items); for (const k of c) this.dirty.add(k); this.save(); return c.length;
  }
}
