// Розмова з компілятором. Якщо він завис або впав, запускаємо новий.
let worker, readyP, waiting = new Map(), nextId = 0, last = {};
export const status = { state: 'loading' }; const subs = new Set();
export const onStatus = f => { subs.add(f); f(status.state); return () => subs.delete(f); };
const setState = s => { status.state = s; subs.forEach(f => f(s)); }, NOT = 'Компілятор не завантажився. Перевір інтернет і онови сторінку.';

export function boot() {
  if (worker) return readyP;
  setState('loading');
  worker = new Worker('./runner-worker.js', { type: 'module' });
  readyP = new Promise((ok, no) => {
    worker.onmessage = ({ data }) => {
      if (data.type === 'ready') { setState('ready'); ok(); }
      else if (data.type === 'broken') { kill(NOT, false); setState('broken'); no(new Error(data.error)); }
      else if (data.type === 'result') { waiting.get(data.id)?.ok(data.result); waiting.delete(data.id); }
      else if (data.type === 'crash') kill('Stack overflow. The method keeps calling itself and never stops.');
    };
    worker.onerror = () => { kill(NOT, false); setState('broken'); no(new Error('worker')); };
  });
  readyP.catch(() => {});
  return readyP;
}
function kill(text, again = true) {
  worker?.terminate(); worker = null; last = {};
  for (const w of waiting.values()) w.ok(w.live ? null : { status: 'fail', problems: [], tests: [{ ok: false, error: text, got: '' }] });
  waiting.clear(); if (again) boot();
}
const send = (kind, request, live) => new Promise(ok => { const id = ++nextId; waiting.set(id, { ok, live }); worker.postMessage({ id, kind, request }); });

export async function run(request) {
  try { await boot(); } catch { return { status: 'fail', problems: [], tests: [{ ok: false, got: '', error: NOT }] }; }
  const timer = setTimeout(() => kill('Time limit exceeded. The program ran too long, most likely an infinite loop.'), 25000);
  return send('Run', request).finally(() => clearTimeout(timer));
}
/** Підкреслення й підказки під час набору. Старі запити, яких компілятор ще не почав, відкидаються: потрібен лише останній. */
export async function ask(kind, request) {
  if (status.state !== 'ready') { if (kind === 'complete') return null; try { await boot(); } catch { return null; } }
  const mine = last[kind] = { before: last[kind]?.busy }; mine.busy = (async () => { await mine.before; if (last[kind] !== mine || !worker) return null; return send(kind === 'check' ? 'Check' : 'Complete', request, true); })();
  return mine.busy;
}
