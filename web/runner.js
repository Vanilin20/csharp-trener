// Розмова з компілятором. Якщо він завис або впав, запускаємо новий.
let worker, readyP, waiting = new Map(), nextId = 0;
export const status = { state: 'loading' }; const subs = new Set();
export const onStatus = f => { subs.add(f); f(status.state); return () => subs.delete(f); };
const setState = s => { status.state = s; subs.forEach(f => f(s)); };

export function boot() {
  if (worker) return readyP;
  setState('loading');
  worker = new Worker('./runner-worker.js', { type: 'module' });
  readyP = new Promise((ok, no) => {
    worker.onmessage = ({ data }) => {
      if (data.type === 'ready') { setState('ready'); ok(); }
      else if (data.type === 'broken') { setState('broken'); kill('Компілятор не завантажився. Перевір інтернет і онови сторінку.', false); no(new Error(data.error)); }
      else if (data.type === 'result') { waiting.get(data.id)?.ok(data.result); waiting.delete(data.id); }
      else if (data.type === 'crash') kill('Програма впала. Найчастіше це метод, що викликає сам себе без кінця.');
    };
    worker.onerror = () => { setState('broken'); kill('Компілятор не завантажився. Перевір інтернет і онови сторінку.', false); no(new Error('worker')); };
  });
  readyP.catch(() => {});
  return readyP;
}
function kill(text, again = true) {
  worker?.terminate(); worker = null;
  for (const w of waiting.values()) w.ok({ status: 'fail', problems: [], tests: [{ ok: false, error: text, got: '' }] });
  waiting.clear(); if (again) boot();
}
export async function run(request) {
  try { await boot(); } catch { return { status: 'fail', problems: [], tests: [{ ok: false, got: '', error: 'Компілятор не завантажився. Перевір інтернет і онови сторінку.' }] }; }
  const id = ++nextId;
  return new Promise(ok => {
    const timer = setTimeout(() => kill('Програма працює надто довго. Найчастіше це нескінченний цикл.'), 25000);
    waiting.set(id, { ok: r => { clearTimeout(timer); ok(r); } });
    worker.postMessage({ id, request });
  });
}
