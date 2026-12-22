import { API } from './config.js';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => ABC[b % 32]).join('').replace(/(.{5})(?=.)/g, '$1-');
export const cleanCode = s => { const c = s.toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 20 && [...c].every(x => ABC.includes(x)) ? c.replace(/(.{5})(?=.)/g, '$1-') : null; };
export const hasServer = !!API;

export class Sync {
  constructor(store, onState) { this.store = store; this.onState = onState; this.busy = false; this.timer = 0; }
  async call(path, body) {
    const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('сервер відповів ' + r.status); return r.json();
  }
  soon(ms = 2500) { if (!hasServer) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.now(), ms); }
  async now() {
    if (!hasServer || this.busy) return; const s = this.store;
    if (!s.code) { s.code = newCode(); s.save(); }
    this.busy = true; this.onState('sync');
    try {
      for (let more = true; more;) {
        const keys = [...s.dirty].slice(0, 100), changes = keys.map(k => ({ k, v: s.items[k].v ?? null, at: s.items[k].at }));
        const code = s.code, r = await this.call('/sync', { code, since: s.seq, changes });
        if (code !== s.code) break; // поки чекали, пристрій під'єднали до іншого коду
        for (const c of changes) if (s.items[c.k].at === c.at) s.dirty.delete(c.k);
        s.seq = r.seq; s.accept(Object.fromEntries(r.items.map(i => [i.k, { v: i.v, at: i.at }])));
        more = s.dirty.size > 0 || r.more;
      }
      this.onState('ok');
    } catch { this.onState(navigator.onLine ? 'error' : 'offline'); } finally { this.busy = false; }
  }
  /** Приєднатися до іншого пристрою: своє нікуди не дівається, а додається до спільного. */
  async link(code) {
    const s = this.store; if (code === s.code) return;
    s.code = code; s.seq = 0; for (const k of Object.keys(s.items)) s.dirty.add(k); s.save(); await this.now();
  }
  async enablePush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Цей браузер не вміє сповіщень. На iPhone спершу додай апку на головний екран і відкрий її звідти.');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Сповіщення заборонено. Дозволь їх у налаштуваннях браузера для цього сайту.');
    await this.now();
    const reg = await navigator.serviceWorker.ready, { key } = await this.call('/key', {});
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await this.register(sub);
  }
  register(sub) { return this.call('/push', { code: this.store.code, endpoint: sub.endpoint, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); }
  async subscription() { if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; }
  /** Нагадати серверу адресу цього пристрою: браузер міг її змінити, а сервер загубити. */
  async refreshPush() { try { const sub = hasServer && await this.subscription(); if (sub) await this.register(sub); } catch { } }
  async disablePush() {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await this.call('/push', { code: this.store.code, endpoint: sub.endpoint, off: true }); await sub.unsubscribe(); }
  }
  async pushOn() { return !!await this.subscription(); }
  async test() {
    const sub = await this.subscription(); if (!sub) throw new Error('Спершу ввімкни сповіщення на цьому пристрої.');
    await this.register(sub);
    // Нову адресу Google починає приймати не одразу, тому пробуємо кілька разів.
    for (let i = 0; i < 8; i++) { if ((await this.call('/test', { code: this.store.code, endpoint: sub.endpoint })).sent) return; await new Promise(r => setTimeout(r, 2000)); }
    throw new Error('Служба сповіщень поки не приймає цей пристрій. Вимкни сповіщення, увімкни знову й повтори за хвилину.');
  }
}
