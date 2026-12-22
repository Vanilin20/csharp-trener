// Компілятор C# живе тут, окремо від сторінки: зависле можна просто вбити.
import { dotnet } from './_framework/dotnet.js';

// ReadLine має зупинити програму посеред рядка. Для цього ставимо запит, на який service worker відповість, коли людина натисне Enter.
const me = crypto.randomUUID(); let n = 0;
function get(id) {
  const x = new XMLHttpRequest(); x.open('GET', './__read?id=' + id, false); try { x.send(); } catch { return; }
  return x.status === 200 && x.getResponseHeader('x-line') ? JSON.parse(x.responseText) : x.status === 204 ? '\0wait' : undefined;
}
function read(key) {
  const id = me + '-' + ++n; postMessage({ type: 'ask', id, key });
  for (let miss = 0; miss < 5;) { const s = get(id); if (s === undefined) miss++; else if (s !== '\0wait') return s; }
  return null;
}

const ready = (async () => {
  const { getAssemblyExports, getConfig, runMain, setModuleImports } = await dotnet.withConfig({ debugLevel: -1 }).create(); // -1: номери рядків, коли програма падає
  setModuleImports('trener', { write: text => postMessage({ type: 'out', text }), read });
  await runMain();
  const api = (await getAssemblyExports(getConfig().mainAssemblyName)).Program;
  // Перша компіляція найповільніша, тому робимо її заздалегідь.
  await api.Run(JSON.stringify({ code: 'Console.WriteLine(1);', tests: [{ in: '' }] }));
  api.Complete(JSON.stringify({ code: 'Console.', pos: 8 }));
  postMessage({ type: 'ready', reader: get('ping') === 'pong' });
  return api;
})().catch(e => { postMessage({ type: 'broken', error: String(e && e.message || e) }); throw e; });

onmessage = async ({ data }) => {
  try {
    const api = await ready;
    postMessage({ type: 'result', id: data.id, result: JSON.parse(await api[data.kind](JSON.stringify(data.request))) });
  } catch (e) {
    postMessage({ type: 'crash', id: data.id, error: String(e && e.message || e) });
  }
};
