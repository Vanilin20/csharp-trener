// Компілятор C# живе тут, окремо від сторінки: зависле можна просто вбити.
import { dotnet } from './_framework/dotnet.js';

const ready = (async () => {
  const { getAssemblyExports, getConfig, runMain } = await dotnet.create();
  await runMain();
  const api = (await getAssemblyExports(getConfig().mainAssemblyName)).Program;
  // Перша компіляція найповільніша, тому робимо її заздалегідь.
  await api.Run(JSON.stringify({ code: 'Console.WriteLine(1);', tests: [{ in: '' }] }));
  api.Complete(JSON.stringify({ code: 'Console.', pos: 8 }));
  postMessage({ type: 'ready' });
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
