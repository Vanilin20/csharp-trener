// Розмова з компілятором. Якщо він завис або впав, запускаємо новий.
let reader = false, ui = null, worker, readyP, waiting = new Map(), nextId = 0, last = {};
export const status = { state: 'loading' }; const subs = new Set();
export const onStatus = f => { subs.add(f); f(status.state); return () => subs.delete(f); };
const setState = s => { status.state = s; subs.forEach(f => f(s)); }, NOT = 'Компілятор не завантажився. Перевір інтернет і онови сторінку.';

export function boot() {
  if (worker) return readyP;
  status.part = 0; setState('loading');
  worker = new Worker('./runner-worker.js', { type: 'module' });
  readyP = new Promise((ok, no) => {
    worker.onmessage = ({ data }) => {
      if (data.type === 'ready') { reader = data.reader; setState('ready'); ok(); }
      else if (data.type === 'part') { status.part = data.part; if (status.state === 'loading') setState('loading'); }
      else if (data.type === 'out') ui?.write(data.text);
      else if (data.type === 'ask') ui?.ask(data);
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
/** Живий запуск. screen: { write(текст), ask({ id, key }), hold(що чекаємо) }. Скільки думає людина, стільки програма й стоїть. */
export async function live(request, screen) {
  try { await boot(); } catch { return { status: 'fail', problems: [], tests: [{ ok: false, got: '', error: NOT }] }; }
  if (!reader && /\.\s*Read|\bRead(Line|Key)\b|Console\s*\.\s*In\b/.test(request.code) && navigator.serviceWorker) { // найперший запуск: апка ще не встигла стати на пристрій
    screen.hold('Preparing the console…'); await Promise.race([navigator.serviceWorker.ready.then(async () => { while (!navigator.serviceWorker.controller) await new Promise(r => setTimeout(r, 100)); }), new Promise(r => setTimeout(r, 90000))]);
    if (navigator.serviceWorker.controller) { kill(''); try { await boot(); } catch { } }
  }
  screen.hold('Building…'); ui = screen; return send('Live', request).finally(() => { if (ui === screen) ui = null; });
}
export const answer = (id, line) => navigator.serviceWorker?.controller?.postMessage({ read: id, line });
/** Зупинити програму може лише новий компілятор: старий зайнятий нею. */
export const stop = () => { ui = null; kill('stopped'); };
let used = 0, calm = 0;
const KIND = { check: 'Check', complete: 'Complete', info: 'Info', sign: 'Sign', find: 'Find', format: 'Format' };
/** Підкреслення й підказки під час набору. Старі запити, яких компілятор ще не почав, відкидаються: потрібен лише останній. */
export async function ask(kind, request) {
  if (status.state !== 'ready') { if (kind !== 'check') return null; try { await boot(); } catch { return null; } }
  used++; clearTimeout(calm); if (used > 400) calm = setTimeout(() => { if (!ui && !waiting.size) { used = 0; kill(''); } }, 20000); // пам'ять компілятора росте з кожною перевіркою
  if (ui) return null; // компілятор зайнятий програмою, що працює
  const mine = last[kind] = { before: last[kind]?.busy }; mine.busy = (async () => { await mine.before; if (last[kind] !== mine || !worker) return null; return send(KIND[kind], request, true); })();
  return mine.busy;
}
