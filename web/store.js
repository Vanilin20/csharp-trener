import { join3 } from './ink.js';
// Уся пам'ять апки: словник записів { ключ: { v, at } }. Новіший запис перемагає, тому два пристрої легко звести докупи.
//   sol:<uuid>   { task, code, at, day }   зарахований код (версії не затираються)
//   draft:<task> текст чернетки            skip:<task> true
//   start        id задачі                 settings { times:[...], theme }
//   sandbox      { code }                  other:draft:<task>, other:sandbox { code, at } друга чернетка, коли змінили на двох пристроях
//   st:<task>    [x, y, поворот] наклейка на дошці, частками її ширини й висоти         ink малюнок маркером
//   board:<w|p>, ink:<w|p> дві дошки старої версії, переносить oldBoard у web/ink.js

export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftDay = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d + n, 12)); };

const newer = (e, mine) => !mine || e.at > mine.at || e.at === mine.at && JSON.stringify(e.v ?? null) > JSON.stringify(mine.v ?? null);
/** Додає чужі записи до своїх. Повертає список ключів, що змінилися. За однакового часу всі пристрої обирають той самий запис. */
export function merge(items, incoming) {
  const changed = [];
  for (const [k, e] of Object.entries(incoming)) if (newer(e, items[k])) { items[k] = { v: e.v, at: e.at }; changed.push(k); }
  return changed;
}

// ---------- який запис правильний ----------
const ID = '[\\w-]{1,60}', isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), isCode = v => typeof v === 'string' && v.length <= 95000, isDay = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), num = v => Number.isFinite(v);
const LOOK = [
  [`sol:${ID}`, v => isObj(v) && new RegExp(`^${ID}$`).test(v.task) && isCode(v.code) && num(v.at) && isDay(v.day)],
  [`draft:${ID}`, isCode], [`skip:${ID}`, v => v === true], [`other:(draft:${ID}|sandbox)`, v => isObj(v) && isCode(v.code)], ['sandbox', v => isObj(v) && isCode(v.code)],
  ['start', v => new RegExp(`^${ID}$`).test(v)],
  ['settings', v => isObj(v) && (v.times === undefined || Array.isArray(v.times) && v.times.length <= 6 && v.times.every(t => /^([01]\d|2[0-3]):[03]0$|^$/.test(t))) && (v.theme === undefined || /^\w{1,20}$/.test(v.theme))],
  [`st:${ID}`, v => Array.isArray(v) && v.length === 3 && v.every(num)], ['ink', v => typeof v === 'string' && /^[\w;,.# -]{0,95000}$/.test(v)],
  ['board:[wp]', v => isObj(v) && Object.entries(v).every(([k, p]) => new RegExp(`^${ID}$`).test(k) && Array.isArray(p) && p.length === 3 && p.every(num))],
  ['ink:[wp]', v => typeof v === 'string' && /^[\w;,.# -]{0,95000}$/.test(v)],
].map(([k, f]) => [new RegExp(`^(?:${k})$`), f]);
/** true: знаємо такий ключ і вигляд правильний; false: зіпсований; undefined: ключа не знаємо (можливо, новіша версія апки). */
export function valid(k, e) {
  if (!isObj(e) || !num(e.at)) return false; const l = LOOK.find(([r]) => r.test(k)); return l && (e.v == null || l[1](e.v));
}
const DAY = 864e5, sane = (items, strict) => Object.fromEntries(Object.entries(items).filter(([k, e]) => { const ok = valid(k, e); return ok || !strict && ok === undefined; }).map(([k, e]) => [k, { v: e.v ?? null, at: Math.min(e.at, Date.now() + DAY) }]));

/** Той самий код: пробіли й переноси поза рядками в лапках не рахуються. */
export function sameCode(a, b) {
  const f = s => s.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\s+/g, (m, q, at) => q ?? (/\w/.test(s[at - 1] || '') && /\w/.test(s[at + m.length] || '') ? ' ' : '')); return a === b || f(a) === f(b);
}

export function solutions(items) {
  const by = {};
  for (const [k, e] of Object.entries(items)) if (k.startsWith('sol:') && e.v) (by[e.v.task] ||= []).push({ id: k, ...e.v });
  for (const list of Object.values(by)) list.sort((a, b) => a.at - b.at);
  return by;
}

/** Різні коди однієї задачі: однаковий код, зданий в інший день, показуємо раз. */
export const versions = list => list.filter((x, i) => !list.slice(i + 1).some(y => sameCode(x.code, y.code)));

/** Дні, коли щось розв'язано. День із майбутнього буває лише від збитого годинника, його не рахуємо. */
export const solvedDays = (items, today = dayOf()) => new Set(Object.entries(items).filter(([k, e]) => k.startsWith('sol:') && e.v && e.v.day <= today).map(([, e]) => e.v.day));

/**
 * Серія й котячі життя. За кожні сім днів серії Шарпик дає одне життя, більше двох не тримає. Пропущений день забирає життя, а серія лишається.
 * Рахується із самих днів, тому на всіх пристроях і у віджеті виходить однаково (widget/…/Days.java). Сьогоднішній ще не зроблений день нічого не забирає.
 */
export function serie(days, today) {
  let n = 0, lives = 0, saved = []; const first = [...days].sort()[0];
  for (let d = first; d && d <= today; d = shiftDay(d, 1)) {
    if (days.has(d)) { if (++n % 7 === 0 && lives < 2) lives++; }
    else if (d === today) break; else if (n && lives) { lives--; saved.push(d); } else { n = lives = 0; saved = []; }
  }
  return { n, lives, saved };
}
export const streak = (days, today) => serie(days, today).n;
/** Те саме для нагадувань і віджета: серія й життя на день останньої задачі, далі вони рахують самі. */
export const stateOf = (days, today) => { const last = [...days].filter(d => d <= today).sort().at(-1) || '', { n, lives } = serie(days, last); return { last, n, lives }; };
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

/** Чернетка чи пісочниця: те, що пишуть просто зараз і що може розійтися на двох пристроях. */
const draft = k => k === 'sandbox' || k.startsWith('draft:'), textOf = v => typeof v === 'string' ? v : v?.code;

/** Записи, які спершу треба звести з чужими, а вже тоді віддавати. */
export const shared = k => k === 'ink' || draft(k);

export class Store {
  constructor(storage, key = 'trener') {
    this.storage = storage; this.key = key; this.listeners = []; this.onFull = null;
    this.items = {}; this.dirty = new Set(); this.seq = 0; this.code = null; this.born = false; this.next = null; this.raw = null; this.stuck = false; this.ink0 = undefined; this.read(); // ink0: малюнок, який ми з сервером бачили востаннє
  }
  /** Підтягує те, що записала інша вкладка. У сховищі завжди лежить повний стан, тому воно головне, крім незаписаного через брак місця. */
  read() {
    const raw = this.storage.getItem(this.key); if (raw === this.raw) return []; const had = this.raw; let d = null;
    try { d = JSON.parse(raw); } catch { try { this.storage.setItem(this.key + '-broken', raw); } catch { } }
    this.raw = raw; if (raw === null && had !== null && !this.stuck) { const gone = Object.keys(this.items); this.items = {}; this.dirty = new Set(); this.seq = 0; this.code = this.next = null; return gone; }
    if (!isObj(d)) return []; const changed = merge(this.items, d.items || {});
    this.dirty = new Set([...(d.dirty || []), ...(this.stuck ? this.dirty : [])]); this.seq = d.seq || 0; this.code = d.code || null; this.next = d.next || null; this.born = d.born ?? !d.seq; this.ink0 = d.ink0; return changed; // born: профілю на сервері ще немає
  }
  pull() { const c = this.read(); if (c.length) this.emit(c, false); return c; }
  save() {
    const raw = JSON.stringify({ items: this.items, dirty: [...this.dirty], seq: this.seq, code: this.code, born: this.born, next: this.next || undefined, ink0: this.ink0 });
    try { this.storage.setItem(this.key, raw); this.raw = raw; this.stuck = false; } catch (e) { console.warn(e); if (!this.stuck) { this.stuck = true; this.onFull?.(); } }
  }
  get(k) { return this.items[k]?.v; }
  set(k, v) {
    const c = this.read().filter(x => x !== k); this.put(k, v); this.save(); if (c.length) this.emit(c, false); this.emit([k], true);
  }
  put(k, v) { if (k === 'ink' && !this.dirty.has(k)) this.ink0 = this.get(k) || ''; this.items[k] = { v, at: Math.max(Date.now(), (this.items[k]?.at || 0) + 1) }; this.dirty.add(k); }
  /** Записи з іншого пристрою. Якщо чернетку встигли змінити й тут, і там, лишаються обидві: новіша на місці, друга поруч. */
  accept(incoming, strict = false) {
    const c = new Set(this.read()), inc = sane(incoming, strict), spare = [];
    for (const [k, e] of Object.entries(inc)) {
      const mine = this.items[k]; if (k === 'ink' && mine && this.dirty.has(k)) { const v = join3(this.ink0 || '', mine.v || '', e.v || ''); this.ink0 = e.v || ''; if (v !== ((newer(e, mine) ? e : mine).v || '')) spare.push([k, v]); continue; }
      if (!draft(k) || !this.dirty.has(k) || !mine) continue; const a = textOf(mine.v), b = textOf(e.v); if (!a || !b || sameCode(a, b)) continue;
      spare.push(['other:' + k, newer(e, mine) ? { code: a, at: mine.at } : { code: b, at: e.at }]);
    }
    for (const k of merge(this.items, inc)) { this.dirty.delete(k); c.add(k); } for (const [k, v] of spare) { this.put(k, v); c.add(k); }
    this.save(); if (c.size) this.emit([...c], false); return [...c];
  }
  /** Сервер прийняв зміни. Те, що встигли змінити ще раз, лишається в черзі. */
  sent(changes, seq) { this.read(); for (const c of changes) { if (c.k === 'ink') this.ink0 = c.v || ''; if (this.items[c.k]?.at === c.at) this.dirty.delete(c.k); } if (seq != null) this.seq = seq; this.save(); }
  /** Інший код пристрою: усе своє піде туди. */
  useCode(code, born = false) { this.read(); this.code = code; this.born = born; this.next = null; this.seq = 0; this.ink0 = ''; this.dirty = new Set(Object.keys(this.items)); this.save(); }
  on(f) { this.listeners.push(f); }
  emit(keys, local) { for (const f of this.listeners) f(keys, local); }
  addSolution(task, code) {
    const now = new Date(), day = dayOf(now), same = Object.entries(this.items).find(([k, e]) => k.startsWith('sol:') && e.v && e.v.task === task && e.v.day === day && sameCode(e.v.code, code));
    if (same) return same[0]; const id = 'sol:' + crypto.randomUUID();
    this.set(id, { task, code, at: +now, day }); return id;
  }
  exportText() { return JSON.stringify({ trener: 1, items: this.items }, null, 1); }
  importText(text) {
    const d = JSON.parse(text); if (!isObj(d) || d.trener !== 1 || !isObj(d.items)) throw new Error('Це не копія тренажера');
    return this.adopt(d.items);
  }
  /** Записи не із сервера: їх ще треба туди віддати. */
  adopt(items) { const c = this.accept(items, true); for (const k of c) this.dirty.add(k); this.save(); return c.length; }
}
