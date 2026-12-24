// Налаштування: звідки йдуть щоденні задачі, нагадування, інші пристрої, копія, тема, віджет.
import { $, $$, esc, head } from './ui.js';
import { cleanCode, hasServer } from './sync.js';
import { applyTheme, themePicker } from './themes.js';
import { dayOf, shiftDay, solvedDays, stateOf } from './store.js';
import { remind, field } from './remind.js';
import { fieldView } from './field.js';
import { steps } from './offer.js';
import qrcode from 'qrcode-generator';

const TIMES = ['17:00', '21:00'], SLOTS = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const STATE = { sync: 'Синхронізую…', ok: 'Усе збережено на всіх пристроях.', offline: 'Немає інтернету, збережено тут.', error: 'Сервер не відповідає, збережено тут.', unknown: 'Код змінили на іншому пристрої. Введи новий код нижче.', users: 'На сервері закінчилося місце, збережено тут.', path: 'Сервер ще оновлюється, збережено тут.' };

/** Усе своє одним файлом. */
export function saveCopy(store) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })); a.download = `csharp-kopiia-${dayOf()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }

/** app: { store, sync, toast, sheet, home(текст), start() → { block, n, of }, pickStart(після) } */
export function createSettings({ store, sync, toast, sheet, home, start, pickStart }) {
  let open = false; // код пристрою ховається, доки не попросять показати
  const settings = () => { const s = store.get('settings') || {}; return { ...s, times: [...Array.isArray(s.times) ? s.times : TIMES, '', '', ''].slice(0, 3) }; };
  const qr = () => { const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#/link/' + store.code); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
  const widgetLink = () => `intent://link/${store.code}#Intent;scheme=sharpyk;S.browser_fallback_url=${encodeURIComponent(location.origin + location.pathname + '#/nowidget')};end`;
  function paintSync() {
    const e = $('#sync'); if (!e) return; const big = sync.big.map(k => k === 'sandbox' ? 'код у пісочниці' : k.startsWith('ink') ? 'малюнок на дошці' : 'один із кодів');
    e.textContent = sync.state === 'big' ? `Збережено все, крім одного: ${[...new Set(big)].join(', ')} завеликий для сервера.` : STATE[sync.state] || '';
  }
  /** Чотири стани: зараз, перед північчю, готово й перервана серія. Число справжнє. */
  function widget() {
    const now = new Date(), today = dayOf(), d = solvedDays(store.items), s = stateOf(d, today), n = Math.max(1, s.n), late = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23), y = shiftDay(today, -1), one = (f, t) => `<figure>${fieldView(f)}<figcaption>${t}</figcaption></figure>`;
    return one(field(now, s), 'Зараз') + one(field(late, { last: y, n, lives: 0 }), 'Перед північчю') + one(field(now, { last: today, n: n + (s.last === today ? 0 : 1) }), 'Готово') + one(field(now, { last: shiftDay(today, -4), n }), 'Серію перервано');
  }
  /** Зразки нагадувань на різний час і різний настрій, з тією самою картинкою й текстом, що прийдуть на телефон. */
  function paintNote(i) {
    const now = new Date(), at = (h, d = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h), ago = n => shiftDay(dayOf(), -n);
    const l = [[at(12), ago(1), 12], [at(17), ago(1), 12], [at(21), ago(1), 12], [at(17), ago(2), 23, 1], [at(17), ago(4), 4], [at(12), ago(1), 29], [at(12), ago(7), 4]], [h, last, n, lives] = l[i % l.length], x = remind(h, { last, n, lives }), e = $('#note'); if (!e) return;
    e.innerHTML = `<span class="nt"><small>Тренажер C#, ${h.getHours()}:00</small><b>${esc(x.title)}</b><span>${esc(x.body)}</span></span><img class="ni" alt="" src="im/w-${x.pic}-i.webp"><img class="nb" alt="" src="im/n-${x.pic}.webp"><span class="na">Виконати задачу</span>`; e.onclick = () => paintNote(i + 1);
  }
  async function paintPush() {
    const on = await sync.pushOn(), box = $('#push'); if (!box) return;
    box.innerHTML = on ? '<button class="btn alt" id="ptest">Надіслати пробне</button><button class="btn quiet" id="poff">Вимкнути тут</button>' : '<button class="btn go" id="pon">Увімкнути тут</button>';
    const act = (id, f, ok) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; try { await f(); if (ok) toast(ok); } catch (e) { toast(e.message); } paintPush(); }; };
    act('#pon', () => sync.enablePush(), 'Сповіщення ввімкнено.'); act('#poff', () => sync.disablePush(), 'Сповіщення вимкнено.'); act('#ptest', () => sync.test(), 'Надіслано. Якщо за хвилину не видно, перевір, чи дозволені сповіщення в налаштуваннях телефона.');
  }
  const busy = (b, f, ok) => async () => { b.disabled = true; try { await f(); if (ok) toast(ok); show(); } catch (e) { b.disabled = false; toast(e.message || 'Не вийшло. Спробуй ще раз.'); } };
  const ask = (title, text, label, f, ok) => { const b = Object.assign(document.createElement('button'), { className: 'btn go', textContent: label }), row = Object.assign(document.createElement('div'), { className: 'row2' }), no = Object.assign(document.createElement('button'), { className: 'btn alt', textContent: 'Скасувати' }); no.onclick = () => $('#look').close(); b.onclick = busy(b, async () => { await f(); $('#look').close(); }, ok); row.append(b, no); sheet(title, `<p>${text}</p>`, row); };

  function devices() {
    if (!store.code) return '<p>Під\'єднай другий пристрій, і всі коди, наклейки й серія стануть спільними.</p><div class="row2"><button class="btn go" id="begin">Показати код</button></div>';
    return `${open ? `<div class="pair"><div class="qr">${qr()}</div><div><p class="sync">${esc(store.code)}</p><button class="btn alt" id="copy">Скопіювати код</button><p>Відкрий QR камерою на іншому пристрої або введи там код. Не показуй його іншим: з ним видно всі твої коди.</p></div></div>
      <div class="row2"><button class="btn alt" id="hide">Сховати код</button><button class="btn alt" id="renew">Новий код</button><button class="btn quiet" id="forget">Стерти із сервера</button></div>` : '<div class="row2"><button class="btn alt" id="reveal">Показати код</button></div>'}<p id="sync" role="status"></p>`;
  }
  function show() {
    const s = settings(), from = start(), y = scrollY, android = /Android/.test(navigator.userAgent);
    $('#set').innerHTML = head('Налаштування') + `<div class="paper" id="set-body">
    <section><h2>Щоденні задачі</h2><p>Ідуть по черзі з блоку «${esc(from.block)}», від задачі ${from.n} з ${from.of}.</p><div class="row2"><button class="btn alt" id="from">Обрати, звідки йти</button></div></section>
    ${hasServer ? `<section class="rem"><h2>Нагадування</h2><p>Приходять, доки за день немає жодної задачі. Якщо тебе довго нема, Шарпик нагадує раз на день, а після тижня замовкає сам.</p>
      <div class="times">${s.times.map((t, i) => `<select data-t="${i}" aria-label="Нагадування ${i + 1}"><option value="">немає</option>${SLOTS.map(x => `<option${x === t ? ' selected' : ''}>${x}</option>`).join('')}</select>`).join('')}</div>
      <div class="row2" id="push"></div><button class="note" id="note" aria-label="Показати інше нагадування"></button><p class="under">Колір і настрій залежать від години й серії. Торкнись, щоб побачити інші.</p></section>
    <section class="dev"><h2>Телефон і ноутбук разом</h2>${devices()}
      <form id="link"><label for="other-code">Код з іншого пристрою</label><input id="other-code" type="text" name="c" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"><button class="btn alt">З'єднати</button></form></section>` : ''}
    <section class="file"><h2>Копія у файл</h2><p>У файлі всі твої коди, дні, наклейки й малюнок із дошки.</p><div class="row2"><button class="btn alt" id="exp">Зберегти копію</button><button class="btn alt" id="pick">Відновити з файлу</button><input type="file" id="imp" accept=".json,application/json" hidden></div></section>
    <section class="theme"><h2>Тема</h2>${themePicker(s.theme)}</section>
    ${hasServer ? `<section class="wid"><h2>Віджет на телефон</h2><div class="wd" aria-hidden="true">${widget()}</div>${android ? `${steps()}<div class="row2"><a class="btn alt" href="sharpyk.apk" download>1. Завантажити</a><button class="btn alt" id="wlink">2. З'єднати</button></div><p class="under">Телефон спитає дозволу встановити апку з Chrome, бо її немає в Google Play.</p>` : '<p>Шарпик із серією на головному екрані. Працює на Android: відкрий ці налаштування на телефоні, і тут з\'являться кнопки.</p>'}</section>` : ''}</div>`;
    $('#from').onclick = () => pickStart(show);
    for (const b of $$('.themes button')) b.onclick = () => { store.set('settings', { ...settings(), theme: b.dataset.theme }); applyTheme(b.dataset.theme); for (const x of $$('.themes button')) x.setAttribute('aria-pressed', x === b); };
    $$('[data-t]').forEach(e => e.onchange = () => { const v = settings(); store.set('settings', { ...v, times: v.times.map((t, i) => i === +e.dataset.t ? e.value : t) }); toast('Час збережено.'); });
    $('#exp').onclick = () => saveCopy(store);
    $('#pick').onclick = () => $('#imp').click();
    $('#imp').onchange = async e => { try { const n = store.importText(await e.target.files[0].text()); applyTheme(settings().theme); show(); toast(n ? `Відновлено записів: ${n}.` : 'У файлі немає нічого нового.'); sync.soon(0); } catch { toast('Це не схоже на копію тренажера.'); } };
    scrollTo(0, y); if (!hasServer) return 'Налаштування';
    const on = (id, f) => { const b = $(id); if (b) b.onclick = f(b); };
    on('#begin', b => busy(b, async () => { await sync.begin(); open = true; })); on('#reveal', () => () => { open = true; show(); }); on('#hide', () => () => { open = false; show(); });
    on('#copy', () => async () => { try { await navigator.clipboard.writeText(store.code); toast('Код скопійовано.'); } catch { getSelection().selectAllChildren($('.sync')); toast('Браузер не дав скопіювати. Код виділено, скопіюй його вручну.'); } });
    on('#renew', () => () => ask('Зробити новий код?', 'Старий перестане діяти всюди: на інших пристроях, у віджеті й у того, хто його бачив. Свої пристрої під\'єднаєш новим кодом, нічого не зникне.', 'Зробити новий код', () => sync.renew(), 'Новий код готовий.'));
    on('#forget', () => () => ask('Стерти все із сервера?', 'Сервер забуде твої коди, дні й нагадування. На цьому пристрої все лишиться, але іншим пристроям уже не передасться.', 'Стерти із сервера', async () => { await sync.forget(); open = false; }, 'Стерто. На цьому пристрої все на місці.'));
    on('#wlink', b => async () => { b.disabled = true; try { if (!store.code) await sync.begin(); location.href = widgetLink(); } catch (e) { toast(e.message); } b.disabled = false; });
    $('#link').onsubmit = async e => {
      e.preventDefault(); const c = cleanCode(e.target.c.value), b = $('#link .btn'); if (!c) return toast('У коді має бути 20 літер і цифр. Перевір, чи все введено.'); if (c === store.code) return toast('Це код цього самого пристрою. Введи код з іншого.');
      b.disabled = true; try { await sync.link(c); applyTheme(settings().theme); show(); toast('Пристрої з\'єднано.'); } catch (x) { b.disabled = false; toast(x.message); }
    };
    paintPush(); paintSync(); paintNote(0); return 'Налаштування';
  }
  /** Відкрили посилання з QR. */
  function link(arg) {
    const c = cleanCode(arg), out = text => setTimeout(() => home(text));
    if (!c || !hasServer) return out('Посилання для з\'єднання неправильне.'); if (c === store.code) return out('Цей пристрій уже під\'єднано.');
    $('#set').innerHTML = head('З\'єднати цей пристрій?') + '<div class="paper empty"><p>Задачі й коди з обох пристроїв складуться разом. Нічого не зникне.</p><div class="row2"><button class="btn go" id="yes">З\'єднати</button><a class="btn alt" href="#/">Не зараз</a></div></div>';
    $('#yes').onclick = async e => { const b = e.target; b.disabled = true; try { await sync.link(c); applyTheme(settings().theme); home('Пристрої з\'єднано.'); } catch (x) { b.disabled = false; toast(x.message); } }; return 'З\'єднання';
  }
  return { show, link, paintSync };
}
