// Компілятор C# живе тут, окремо від сторінки: зависле можна просто вбити.
import { dotnet } from './_framework/dotnet.js';

// ReadLine має зупинити програму посеред рядка. Для цього ставимо запит, на який service worker відповість, коли людина натисне Enter.
const me = crypto.randomUUID(); let n = 0;
function get(id) {
  const x = new XMLHttpRequest(); x.open('GET', './__read?id=' + id, false); try { x.send(); } catch { return; }
  return x.status === 200 && x.getResponseHeader('x-line') ? JSON.parse(x.responseText) : x.status === 204 ? '\0wait' : undefined;
}
/** what: 0 рядок, 1 клавіша, 2 що вже натиснули (відповідь одразу), 3 чи екран устиг. */
let heard = false;
function read(what) {
  if (what === 3 && !heard) return null;
  const id = me + '-' + ++n; postMessage({ type: 'ask', id, key: what === 1, poll: what === 2, sync: what === 3 });
  for (let miss = 0; miss < 5;) { const s = get(id); if (s === undefined) miss++; else if (s !== '\0wait') return s; }
  return null;
}

const ready = (async () => {
  const { getAssemblyExports, getConfig, runMain, setModuleImports } = await dotnet.withConfig({ debugLevel: -1 }).withModuleConfig({ onDownloadResourceProgress: (n, all) => postMessage({ type: 'part', part: all ? n / all : 0 }) }).create(); // -1: номери рядків, коли програма падає
  setModuleImports('trener', { write: text => postMessage({ type: 'out', text }), read });
  await runMain();
  const api = (await getAssemblyExports(getConfig().mainAssemblyName)).Program;
  // Перша компіляція найповільніша, тому робимо її заздалегідь.
  await api.Run(JSON.stringify({ code: 'Console.WriteLine(1);', tests: [{ in: '' }] }));
  api.Complete(JSON.stringify({ code: 'Console.', pos: 8 }));
  heard = get('ping') === 'pong'; postMessage({ type: 'ready', reader: heard });
  return api;
})().catch(e => { postMessage({ type: 'broken', error: String(e && e.message || e) }); throw e; });

onmessage = async ({ data }) => {
  try {
    const api = await ready;
    postMessage({ type: 'result', id: data.id, result: JSON.parse(await api[data.kind](JSON.stringify(data.request))) });
  } catch (e) {
    if (!/^(Run|Live)$/.test(data.kind)) return postMessage({ type: 'result', id: data.id, result: null }); // підказка не вдалася, програмі це не заважає
    postMessage({ type: 'crash', id: data.id, error: String(e && e.message || e) });
  }
};
