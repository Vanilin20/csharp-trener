// Справжній Chrome без жодної бібліотеки: кілька «пристроїв» в одному запуску, сервер синхронізації підставлений локальний.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { DatabaseSync } from 'node:sqlite';
import worker from '../../sync/worker.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), ROOT = new URL('../../', import.meta.url);
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/** Порожня база сервера: у кожної перевірки своя. */
export function cloud() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('sync/schema.sql', ROOT), 'utf8'));
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { raw: db, down: false, DB: { prepare: s => st(s), batch: async l => { db.exec('BEGIN'); try { for (const x of l) await x.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } } };
}

export async function launch(dist = new URL('dist/', ROOT)) {
  const files = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = new URL('.' + p, dist); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(b); }); });
  await new Promise(r => files.listen(0, '127.0.0.1', r)); const url = `http://localhost:${files.address().port}/`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trener-')), kid = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const end = await new Promise((ok, no) => { let s = ''; kid.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) ok(m[0]); }); setTimeout(() => no(new Error('Chrome не запустився ' + s)), 20000).unref(); });
  const ws = new WebSocket(end), calls = new Map(), tabs = new Map(); let n = 0; await new Promise(r => { ws.onopen = r; });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; calls.set(id, { ok, no, method }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id) { const c = calls.get(d.id); calls.delete(d.id); return d.error ? c.no(new Error(c.method + ': ' + d.error.message)) : c.ok(d.result); } tabs.get(d.sessionId)?.on(d.method, d.params); };

  /** Окремий пристрій зі своєю пам'яттю. env: сервер, спільний для кількох пристроїв. */
  async function device({ w = 1280, h = 800, phone = w < 900, env = cloud(), dark } = {}) {
    const { browserContextId } = await send('Target.createBrowserContext');
    async function tab(hash = '') {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId), errors = [];
      tabs.set(sessionId, { async on(m, p) {
        if (m === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description?.slice(0, 300) || p.exceptionDetails.text); else if (m === 'Log.entryAdded' && p.entry.level === 'error' && !/vibrate|workers\.dev|ERR_|__read/.test(p.entry.text + p.entry.url)) errors.push(p.entry.text + ' ' + (p.entry.url || ''));
        else if (m === 'Fetch.requestPaused') { // сервер синхронізації
          const { requestId, request: q } = p; if (env.down) return s('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => { }); if (env.gate) await env.gate;
          const r = await worker.fetch(new Request(q.url, { method: q.method, headers: { origin: 'http://localhost:5188', 'content-type': 'application/json' }, body: q.method === 'POST' ? q.postData : undefined }), env), body = Buffer.from(await r.text()).toString('base64');
          s('Fetch.fulfillRequest', { requestId, responseCode: r.status, responseHeaders: [['access-control-allow-origin', '*'], ['access-control-allow-headers', 'content-type'], ['content-type', 'application/json']].map(([name, value]) => ({ name, value })), body }).catch(() => { });
        }
      } });
      for (const d of ['Runtime', 'Page', 'Log']) await s(d + '.enable'); await s('Fetch.enable', { patterns: [{ urlPattern: '*workers.dev*' }] });
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: phone }); if (phone) await s('Emulation.setTouchEmulationEnabled', { enabled: true }); if (dark) await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      const t = {
        s, errors, phone, targetId,
        async ev(x) { const r = await s('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error(x.slice(0, 90) + ': ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300)); return r.result.value; },
        async until(x, ms = 20000) { for (const from = Date.now(); Date.now() - from < ms; await wait(50)) if (await t.ev(x).catch(() => false)) return; throw new Error(`не дочекався: ${x}\n  на екрані: ${(await t.ev('document.body.innerText').catch(() => '')).replace(/\s+/g, ' ').slice(0, 300)}`); },
        async open(h = '') { await s('Page.navigate', { url: 'about:blank' }); await s('Page.navigate', { url: url + h }); await t.until('!!window.T && !!document.body.dataset.at'); },
        async go(h) { await t.ev(`location.hash=${JSON.stringify(h)}`); await wait(150); },
        async spot(q) { return t.ev(`(()=>{const e=${q.startsWith('(') ? q : `[...document.querySelectorAll(${JSON.stringify(q)})].find(e=>e.checkVisibility())`};if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`); },
        /** Справжнє натискання мишею чи пальцем. Не натисне те, чого не видно або що закрите. */
        async click(q) {
          const from = Date.now(); let p; while (!(p = await t.spot(q)) && Date.now() - from < 5000) await wait(50); if (!p) throw new Error('немає ' + q); await t.tap(...p);
        },
        async tap(x, y) { if (phone) { await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); await wait(120); },
        async drag(a, b, steps = 12, hold = 0) {
          const at = i => ({ x: a[0] + (b[0] - a[0]) * i / steps, y: a[1] + (b[1] - a[1]) * i / steps }), T = (type, q) => s('Input.dispatchTouchEvent', { type, touchPoints: q ? [q] : [] }), M = (type, q, buttons = 1) => s('Input.dispatchMouseEvent', { type, ...q, button: 'left', buttons, clickCount: 1 });
          await (phone ? T('touchStart', at(0)) : M('mousePressed', at(0))); for (let i = 1; i <= steps; i++) { await wait(12); await (phone ? T('touchMove', at(i)) : M('mouseMoved', at(i))); } if (hold) await wait(hold); await (phone ? T('touchEnd') : M('mouseReleased', at(steps), 0)); await wait(100);
        },
        type: text => s('Input.insertText', { text }),
        async key(key, { code = key, vk = 0, text, mod = 0 } = {}) { await s('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text, modifiers: mod }); await s('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers: mod }); },
        async shot(file) { fs.writeFileSync(file, Buffer.from((await s('Page.captureScreenshot')).data, 'base64')); },
        code: c => t.ev(`T.ed.text=${JSON.stringify(c)}`), get text() { return t.ev('T.ed.text'); }, status: () => t.ev(`document.querySelector('#stat [role=status]').innerText.replace(/\\s+/g,' ').trim()`),
        ready: () => t.until(`T.runner.status.state==='ready'`, 60000), idle: () => t.until(`!document.querySelector('#check').disabled && !document.querySelector('#run').disabled`, 60000),
        get: k => t.ev(`T.store.get(${JSON.stringify(k)})`), async close() { await send('Target.closeTarget', { targetId }); },
      };
      await t.open(hash); return t;
    }
    return { tab, env, close: () => send('Target.disposeBrowserContext', { browserContextId }) };
  }
  return { device, url, wait, async close() { await Promise.race([send('Browser.close'), wait(1500)]); ws.close(); kid.kill(); kid.stderr.destroy(); files.close(); files.closeAllConnections(); await wait(200); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } } };
}
/** Зразкові розв'язки з tasks/*.txt. */
export function solutions() {
  const out = {}; for (const f of fs.readdirSync(new URL('tasks/', ROOT)).filter(f => f.endsWith('.txt'))) for (const b of fs.readFileSync(new URL('tasks/' + f, ROOT), 'utf8').replace(/\r/g, '').split(/^### /m).slice(1)) out[b.split(' |')[0]] = b.split(/^--- sol\n/m)[1].split(/^(?:--- |== )/m)[0].trim(); return out;
}
