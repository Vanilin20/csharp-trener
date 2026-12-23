// Сервер тренажера на Cloudflare: зберігає записи й нагадує про щоденну задачу.
// POST /sync {code, since, changes:[{k,v,at}], create?} -> {seq, items, more}; невідомий код без create: 404 unknown
// POST /days {code} -> {days}: лише дні, для віджета     POST /move {code, to}: той самий профіль під новим кодом     POST /forget {code}
// POST /key -> {key}      POST /push {code, endpoint, tz, off?}      POST /test {code, endpoint?}
const LIMIT = { item: 100_000, items: 8000, page: 300, changes: 100, users: 1000, body: 4e6 }, CODE = /^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/;
const ORIGINS = ["https://vanilin20.github.io", "http://localhost:5188"];
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', ok = ORIGINS.includes(origin);
    const cors = { 'access-control-allow-origin': ok ? origin : 'null', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400', vary: 'origin' };
    const send = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || !ok) return send({ error: 'no' }, 403);
    if (+req.headers.get('content-length') > LIMIT.body) return send({ error: 'big' }, 413);
    if (env.RATE && !(await env.RATE.limit({ key: req.headers.get('cf-connecting-ip') || 'ніхто' })).success) return send({ error: 'often' }, 429);
    try {
      const path = new URL(req.url).pathname;
      if (path === '/key') return send({ key: (await vapid(env.DB)).pub });
      const b = await req.json(); if (!CODE.test(b.code || '')) return send({ error: 'code' }, 400);
      const idOf = async code => b64(await crypto.subtle.digest('SHA-256', enc.encode(code))), user = await idOf(b.code);
      if (path === '/sync') return send(await sync(env.DB, user, b));
      if (path === '/days') { await known(env.DB, user); return send({ days: (await env.DB.prepare("SELECT DISTINCT json_extract(v, '$.day') d FROM items WHERE user=? AND k>='sol:' AND k<'sol;' AND v!='null' ORDER BY d").bind(user).all()).results.map(x => x.d).filter(d => DAY.test(d)) }); }
      if (path === '/move') { if (!CODE.test(b.to || '')) return send({ error: 'code' }, 400); await move(env.DB, user, await idOf(b.to)); return send({ ok: true }); }
      if (path === '/forget') { await env.DB.batch([['users', 'id'], ['items', 'user'], ['subs', 'user']].map(([t, c]) => env.DB.prepare(`DELETE FROM ${t} WHERE ${c}=?`).bind(user))); return send({ ok: true }); }
      if (path === '/push') return send(await push(env.DB, user, b));
      if (path === '/test') { const s = (await env.DB.prepare('SELECT endpoint FROM subs WHERE user=?').bind(user).all()).results; return send({ sent: await notify(env, s.map(x => x.endpoint).filter(e => !b.endpoint || e === b.endpoint)) }); }
      return send({ error: 'path' }, 404);
    } catch (e) { if (!e.status) console.error(e); return send({ error: e.status ? e.message : 'fail' }, e.status || 500); }
  },
  async scheduled(event, env) { await remind(env, new Date(event.scheduledTime)); },
};

const bad = (m, status = 400) => Object.assign(new Error(m), { status }), DAY = /^\d{4}-\d\d-\d\d$/;
const has = (db, user) => db.prepare('SELECT seq FROM users WHERE id=?').bind(user).first(), known = async (db, user) => { if (!await has(db, user)) throw bad('unknown', 404); };
/** Найпізніший день, який десь на Землі вже може бути. Пізніший означає збитий годинник. */
const latest = (now = Date.now()) => new Date(now + 14 * 3600e3).toISOString().slice(0, 10);

async function move(db, user, to) {
  await known(db, user); if (await has(db, to)) throw bad('taken', 409);
  await db.batch([['users', 'id'], ['items', 'user'], ['subs', 'user']].map(([t, c]) => db.prepare(`UPDATE ${t} SET ${c}=?2 WHERE ${c}=?1`).bind(user, to)));
}

async function sync(db, user, { since = 0, changes = [], create = false }) {
  if (!Array.isArray(changes) || changes.length > LIMIT.changes) throw bad('changes');
  if (!await has(db, user)) {
    if (!create) throw bad('unknown', 404); if (!changes.length) return { seq: 0, more: false, items: [] }; // порожній профіль місця не займає
    if ((await db.prepare('SELECT COUNT(*) n FROM users').first()).n >= LIMIT.users) throw bad('users', 403);
    await db.prepare('INSERT OR IGNORE INTO users(id, seq, last_day) VALUES(?, 0, \'\')').bind(user).run();
  }
  const rows = [], far = latest();
  for (const c of changes) {
    const v = JSON.stringify(c.v ?? null);
    if (typeof c.k !== 'string' || c.k.length > 100 || !Number.isFinite(c.at) || v.length > LIMIT.item) throw bad('item');
    rows.push({ k: c.k, v, at: Math.min(c.at, Date.now() + 86400e3), day: c.k.startsWith('sol:') && c.v?.day || '' });
  }
  if (rows.length) {
    const n = (await db.prepare('SELECT COUNT(*) n FROM items WHERE user=?').bind(user).first()).n;
    if (n + rows.length > LIMIT.items) { // повний профіль: старі записи міняти можна, нові ні
      const old = (await db.prepare('SELECT COUNT(*) n FROM items WHERE user=?1 AND k IN (SELECT value FROM json_each(?2))').bind(user, JSON.stringify(rows.map(r => r.k))).first()).n; if (n + rows.length - old > LIMIT.items) throw bad('full', 413);
    }
    // Номер змін і самі записи в одній транзакції, щоб інший пристрій не проскочив повз.
    const up = db.prepare(`INSERT INTO items(user, k, v, at, seq) VALUES(?1, ?2, ?3, ?4, (SELECT seq FROM users WHERE id=?1))
      ON CONFLICT(user, k) DO UPDATE SET v=excluded.v, at=excluded.at, seq=excluded.seq WHERE excluded.at > items.at OR excluded.at = items.at AND excluded.v > items.v`);
    const day = rows.reduce((a, r) => DAY.test(r.day) && r.day <= far && r.day > a ? r.day : a, '');
    await db.batch([db.prepare('UPDATE users SET seq=seq+1, last_day=MAX(last_day, ?2) WHERE id=?1').bind(user, day), ...rows.map(r => up.bind(user, r.k, r.v, r.at))]);
  }
  const top = (await db.prepare('SELECT seq FROM users WHERE id=?').bind(user).first()).seq;
  // Записи з одним номером віддаємо разом, тож сторінка ріжеться лише по межі номера.
  const got = (await db.prepare('SELECT k, v, at, seq FROM items WHERE user=? AND seq>? AND seq<=? ORDER BY seq LIMIT ?').bind(user, +since || 0, top, LIMIT.page + 1).all()).results;
  let more = false, seq = top, out = got;
  if (got.length > LIMIT.page) { more = true; const cut = got[LIMIT.page].seq; out = got.filter(r => r.seq < cut); seq = cut - 1; }
  return { seq, more, items: out.map(r => ({ k: r.k, v: JSON.parse(r.v), at: r.at })) };
}

async function push(db, user, { endpoint, tz, off }) {
  const u = new URL(endpoint); if (u.protocol !== 'https:' || !/(^|\.)(googleapis\.com|push\.apple\.com|mozilla\.com|notify\.windows\.com)$/.test(u.hostname) || endpoint.length > 1000) throw bad('endpoint');
  if (off) { await db.prepare('DELETE FROM subs WHERE endpoint=?').bind(endpoint).run(); return { ok: true }; }
  new Intl.DateTimeFormat('en', { timeZone: tz }); await known(db, user);
  await db.batch([
    db.prepare('INSERT INTO subs(endpoint, user, tz) VALUES(?1, ?2, ?3) ON CONFLICT(endpoint) DO UPDATE SET user=?2, tz=?3, fails=0').bind(endpoint, user, tz),
    db.prepare('DELETE FROM subs WHERE user=?1 AND endpoint NOT IN (SELECT endpoint FROM subs WHERE user=?1 ORDER BY rowid DESC LIMIT 6)').bind(user),
  ]);
  return { ok: true };
}

/** Котра година й день у поясі людини, заокруглено до півгодини. */
export function localSlot(date, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${+p.minute < 30 ? '00' : '30'}` };
}

const USUAL = ['17:00', '21:00'], num = d => Date.parse(d + 'T00:00Z') / 864e5;
/**
 * Чи час нагадати цій людині. Нагадування легко знецінити, тому що довша тиша, то рідше: до трьох днів у всі вибрані години, далі раз на день, після тижня мовчимо, доки людина не повернеться сама.
 * Зіпсований запис однієї людини нікому більше не заважає.
 */
function due(r, date) {
  try {
    const { day, time } = localSlot(date, r.tz); for (const m of [30, 60]) { const b = localSlot(new Date(date - m * 6e4), r.tz); if (b.day === day && b.time === time) return false; } // восени та сама година настає двічі
    let times; try { times = JSON.parse(r.settings)?.times; } catch { } if (!Array.isArray(times)) times = USUAL;
    const gap = DAY.test(r.last_day) ? num(day) - num(r.last_day) : null; if (gap === 0 || gap === -1 || gap > 7) return false; // -1: уже завтрашній день на сході
    const at = t => +t.split(':')[0] * 60 + +t.split(':')[1], list = times.filter(t => /^\d\d:\d\d$/.test(t)).sort((a, b) => at(a) - at(b)); return (gap === null || gap > 3 ? list.slice(0, 1) : list).includes(time);
  } catch (e) { console.error('remind', String(e)); return false; }
}
export async function remind(env, date) {
  if (date.getUTCHours() === 3 && date.getUTCMinutes() < 30) await env.DB.prepare('DELETE FROM users WHERE NOT EXISTS (SELECT 1 FROM items WHERE user=users.id) AND NOT EXISTS (SELECT 1 FROM subs WHERE user=users.id)').run();
  const rows = (await env.DB.prepare('SELECT s.endpoint, s.tz, u.last_day, i.v AS settings FROM subs s JOIN users u ON u.id=s.user LEFT JOIN items i ON i.user=s.user AND i.k=\'settings\'').all()).results;
  return notify(env, rows.filter(r => due(r, date)).map(r => r.endpoint), true);
}

/** Ключ, яким підписуються сповіщення. Створюється сам під час першого звертання й живе лише в базі. */
async function vapid(db) {
  const read = async () => JSON.parse((await db.prepare("SELECT v FROM meta WHERE k='vapid'").first())?.v || "null");
  let k = await read(); if (k) return k;
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  k = { pub: b64(await crypto.subtle.exportKey("raw", pair.publicKey)), jwk: await crypto.subtle.exportKey("jwk", pair.privateKey) };
  await db.prepare("INSERT OR IGNORE INTO meta(k, v) VALUES('vapid', ?)").bind(JSON.stringify(k)).run(); return read();
}

/** Порожнє сповіщення: текст складає сам телефон, тому нічого особистого через Google чи Apple не йде. */
async function notify(env, endpoints, count = false) {
  if (!endpoints.length) return 0;
  const v = await vapid(env.DB), key = await crypto.subtle.importKey("jwk", v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const tokens = {}; let sent = 0;
  const token = async aud => {
    const body = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: ORIGINS[0] })));
    return body + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)));
  };
  for (const e of endpoints) try {
    const aud = new URL(e).origin; tokens[aud] ??= await token(aud);
    const r = await fetch(e, { method: 'POST', headers: { authorization: `vapid t=${tokens[aud]}, k=${v.pub}`, ttl: '7200', urgency: 'high', topic: 'daily' }, signal: AbortSignal.timeout(10000) });
    // Щойно створену адресу Google може кілька секунд не впізнавати (410), тому одна відмова ще нічого не означає.
    if (r.ok) { sent++; if (count) await env.DB.prepare("UPDATE subs SET fails=0 WHERE endpoint=?").bind(e).run(); }
    else if (r.status !== 404 && r.status !== 410) console.error("push", r.status, await r.text());
    else if (count) await env.DB.batch([env.DB.prepare("UPDATE subs SET fails=fails+1 WHERE endpoint=?").bind(e), env.DB.prepare("DELETE FROM subs WHERE endpoint=? AND fails>=3").bind(e)]);
  } catch (x) { console.error('push', String(x)); } // один пристрій не відповів, решта своє отримає
  return sent;
}
