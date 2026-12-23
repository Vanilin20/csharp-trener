import { API } from './config.js'; import { shared } from './store.js';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => ABC[b % 32]).join('').replace(/(.{5})(?=.)/g, '$1-');
export const cleanCode = s => { const c = s.toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 20 && [...c].every(x => ABC.includes(x)) ? c.replace(/(.{5})(?=.)/g, '$1-') : null; };
export const hasServer = !!API;

const fail = (kind, text) => Object.assign(new Error(text), { kind }), size = v => JSON.stringify(v ?? null).length, BIG = 100000, wait = ms => new Promise(r => setTimeout(r, ms));
const NOTE = { offline: 'Немає інтернету. Спробуй, коли з\'явиться.', error: 'Сервер не відповідає. Спробуй трохи пізніше.', unknown: 'Такого коду немає. Перевір, чи все введено правильно.', path: 'Сервер цього ще не вміє. Спробуй пізніше.', users: 'На сервері закінчилося місце для нових людей. Усе працює й без нього, лише на цьому пристрої.' };
export class Sync {
  /** onState: off, sync, ok, offline, error, unknown (код змінили на іншому пристрої), big (запис завеликий для сервера) */
  constructor(store, onState) { this.store = store; this.onState = s => { this.state = s; onState(s); }; this.state = store.code ? '' : 'off'; this.job = null; this.timer = 0; this.big = []; }
  async call(path, body) {
    let r; try { r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw fail('offline', NOTE.offline); }
    if (r.ok) return r.json(); const { error } = await r.json().catch(() => ({})), kind = NOTE[error] ? error : 'error'; throw fail(kind, NOTE[kind]);
  }
  soon(ms = 2500) { if (!hasServer || !this.store.code) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.now(), ms); }
  now() { if (!hasServer || !this.store.code) return Promise.resolve(); return this.job ||= this.run().finally(() => { this.job = null; }); }
  /** Дочекатися поточного запиту й зробити ще один, уже з новим кодом. */
  async again() { await this.job; await this.now(); }
  async run() {
    const s = this.store; s.pull(); const code = s.code; this.onState('sync'); this.big = [];
    try {
      // Спершу забрати чуже, тоді віддавати своє: інакше чернетка чи малюнок, змінені на двох пристроях, мовчки затерли б другий.
      for (let look = [...s.dirty].some(shared), more = true; more;) {
        const changes = []; let sum = 0; this.big = [...s.dirty].filter(k => size(s.items[k]?.v) > BIG);
        if (!look) for (const k of s.dirty) { const e = s.items[k], n = size(e?.v); if (!e || n > BIG) continue; if (changes.length === 100 || sum + n > 1e6 && changes.length) break; sum += n; changes.push({ k, v: e.v ?? null, at: e.at }); }
        const r = await this.call('/sync', { code, since: s.seq, changes, create: s.born }); if (code !== s.code) return; // поки чекали, пристрій під'єднали до іншого коду
        if (changes.length) s.born = false; s.sent(changes, r.seq); s.accept(Object.fromEntries(r.items.map(i => [i.k, { v: i.v, at: i.at }])));
        more = r.more || look || [...s.dirty].some(k => !this.big.includes(k) && s.items[k]); if (!r.more) look = false;
      }
      this.onState(this.big.length ? 'big' : 'ok');
    } catch (e) {
      if (code !== s.code) return; if (!e.kind) console.error(e);
      if (e.kind === 'unknown' && s.next) { s.code = s.next; s.next = null; s.save(); return this.run(); } // код уже змінено, а відповідь загубилася
      this.onState(e.kind || 'error');
    }
  }
  /** Увімкнути спільну пам'ять: лише тепер сервер дізнається про цей пристрій. */
  async begin() {
    const s = this.store; if (!s.code) { if (!s.get('settings')) s.set('settings', {}); s.useCode(newCode(), true); } await this.again(); if (this.state !== 'ok' && this.state !== 'big') throw fail(this.state, NOTE[this.state] || NOTE.error);
  }
  /** Приєднатися до іншого пристрою: своє нікуди не дівається, а додається до спільного. */
  async link(code) {
    const s = this.store; if (code === s.code) return this.again();
    const r = await this.call('/sync', { code, since: 0, changes: [], join: true }); if (!r.seq && !r.items.length) throw fail('unknown', NOTE.unknown);
    s.useCode(code); await this.again(); await this.refreshPush();
  }
  /** Новий код замість старого: інші пристрої й усі, хто бачив старий, більше нічого не отримають. */
  async renew() { const s = this.store, to = newCode(); await this.again(); s.next = to; s.save(); try { await this.call('/move', { code: s.code, to }); } catch (e) { if (e.kind !== 'offline') { s.next = null; s.save(); } throw e; } s.code = to; s.next = null; s.save(); }
  /** Стерти все із сервера. На цьому пристрої нічого не зникає. */
  async forget() { await this.job; await this.call('/forget', { code: this.store.code }); try { await (await this.subscription())?.unsubscribe(); } catch { } this.store.useCode(null); this.onState('off'); }
  async enablePush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Цей браузер не вміє сповіщень. На iPhone спершу додай апку на головний екран і відкрий її звідти.');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Сповіщення заборонено. Дозволь їх у налаштуваннях браузера для цього сайту.');
    await this.begin();
    const reg = await navigator.serviceWorker.ready, { key } = await this.call('/key', {});
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await this.register(sub);
  }
  register(sub) { return this.call('/push', { code: this.store.code, endpoint: sub.endpoint, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); }
  async subscription() { if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; }
  /** Нагадати серверу адресу цього пристрою: браузер міг її змінити, а сервер загубити. */
  async refreshPush() { try { const sub = hasServer && this.store.code && await this.subscription(); if (sub) await this.register(sub); } catch { } }
  async disablePush() {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await sub.unsubscribe(); await this.call('/push', { code: this.store.code, endpoint: sub.endpoint, off: true }).catch(() => { }); } // сервер сам прибере мертву адресу
  }
  async pushOn() { return !!await this.subscription(); }
  async test() {
    const sub = await this.subscription(); if (!sub) throw new Error('Спершу ввімкни сповіщення на цьому пристрої.');
    await this.register(sub);
    // Нову адресу Google починає приймати не одразу, тому пробуємо кілька разів.
    for (let i = 0; i < 8; i++) { if ((await this.call('/test', { code: this.store.code, endpoint: sub.endpoint })).sent) return; await wait(2000); }
    throw new Error('Служба сповіщень поки не приймає цей пристрій. Вимкни сповіщення, увімкни знову й повтори за хвилину.');
  }
}
