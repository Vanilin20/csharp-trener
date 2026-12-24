// Складає готову апку в dist/. Перед цим треба: verify -o web/tasks.json і dotnet publish src/Runner.
import * as esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const art = process.env.ArtifactsPath || 'artifacts', fw = path.join(art, 'publish/Runner/release/wwwroot/_framework'), out = 'dist';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
await esbuild.build({ entryPoints: ['web/app.js'], bundle: true, format: 'esm', minify: true, target: 'es2022', outfile: out + '/app.js', logLevel: 'warning' });
for (const f of ['index.html', 'first.js', 'style.css', 'manifest.webmanifest', 'runner-worker.js', 'tasks.json', 'docs.json', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-mask-192.png', 'icon-mask-512.png', 'badge.png']) fs.copyFileSync('web/' + f, `${out}/${f}`);
for (const d of ['fonts', 'im']) fs.cpSync('web/' + d, `${out}/${d}`, { recursive: true });
fs.cpSync(fw, out + '/_framework', { recursive: true }); fs.writeFileSync(out + '/.nojekyll', '');
const files = {}; const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name[0] !== '.') files[path.relative(out, p).replaceAll('\\', '/')] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16); } };
walk(out);
const list = JSON.stringify(files), version = crypto.createHash('sha256').update(list + fs.readFileSync('web/sw.js') + fs.readFileSync('web/remind.js')).digest('hex').slice(0, 12);
await esbuild.build({ entryPoints: ['web/sw.js'], bundle: true, format: 'iife', minify: true, target: 'es2022', outfile: out + '/sw.js', logLevel: 'warning', define: { __FILES__: list, __VERSION__: JSON.stringify(version) } });
fs.copyFileSync('web/sharpyk.apk', out + '/sharpyk.apk'); // віджет для Android: лише завантаження, на пристрої не зберігається
console.log(`dist готова: файлів ${Object.keys(files).length + 1}, версія ${version}`);
