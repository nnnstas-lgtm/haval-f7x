const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get() { try { return JSON.parse(localStorage.getItem('haval') || '[]'); } catch { return []; } },
  add(r) { try { localStorage.setItem('haval', JSON.stringify([r, ...this.get().map(({ log, ...x }) => x)].slice(0, 20))); } catch {} } };
const notes = { get(k) { try { return JSON.parse(localStorage.getItem('haval_' + k) || '{}'); } catch { return {}; } },
  set(k, id, v) { const o = this.get(k); if (v.trim()) o[id] = v.trim().slice(0, 120); else delete o[id]; try { localStorage.setItem('haval_' + k, JSON.stringify(o)); } catch {} } };
const SERVICES = ['fff0', 'ffe0', '18f0', 'ffb0'].map(x => `0000${x}-0000-1000-8000-00805f9b34fb`)
  .concat('e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455');
let elm = null, link = null, demo = false, ctl = {}, live = false, wake = null;

class BleLink {
  async open(known) {
    this.dev = known || await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
    this.dev.addEventListener('gattserverdisconnected', () => this.onClose && this.onClose());
    const g = await this.dev.gatt.connect();
    for (const u of SERVICES) {
      let cs; try { cs = await (await g.getPrimaryService(u)).getCharacteristics(); } catch { continue; }
      const n = cs.find(c => c.properties.notify || c.properties.indicate), ws = cs.filter(c => c.properties.write || c.properties.writeWithoutResponse);
      if (!n || !ws.length) continue;
      this.out = ws.find(c => c !== n) || ws[0];
      const dec = new TextDecoder();
      n.addEventListener('characteristicvaluechanged', e => this.onData && this.onData(dec.decode(e.target.value)));
      await n.startNotifications(); return this;
    }
    this.close(); throw new ScanError('Это устройство не похоже на адаптер ELM327. Выберите другое: обычно OBD, OBDII, V-LINK, Vgate или IOS');
  }
  write(s) {
    const d = new TextEncoder().encode(s), c = this.out;
    if (c.properties.write) return c.writeValueWithResponse ? c.writeValueWithResponse(d) : c.writeValue(d);
    return c.writeValueWithoutResponse ? c.writeValueWithoutResponse(d) : c.writeValue(d);
  }
  close() { try { this.dev.gatt.disconnect(); } catch {} }
}
// Приложение для iPhone отдаёт странице соединение с адаптером Wi-Fi.
const native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.obd;
let nativeLink = null;
window.obdEvent = (type, data) => {
  const l = nativeLink; if (!l) return;
  if (type === 'open') l.ok && l.ok(l);
  else if (type === 'data') l.onData && l.onData(data);
  else { nativeLink = null; if (l.ok) l.fail(new ScanError('Адаптер Wi-Fi не найден')); else l.onClose && l.onClose(); }
};
class WifiLink {
  open() {
    nativeLink = this;
    return new Promise((ok, fail) => { const end = f => x => { clearTimeout(t); this.ok = this.fail = null; f(x); };
      const t = setTimeout(() => { native.postMessage({ op: 'close' }); if (this.fail) this.fail(new ScanError('Адаптер Wi-Fi не найден')); }, 5000);
      this.ok = end(ok); this.fail = end(fail); native.postMessage({ op: 'open' }); });
  }
  async write(s) { native.postMessage({ op: 'write', data: s }); }
  close() { if (nativeLink === this) nativeLink = null; native.postMessage({ op: 'close' }); }
}
// Подключается сам, пока открыт главный экран, и узнаёт машину.
let autoId = 0;
async function autoConnect() {
  const id = ++autoId, say = (t, c, sub = '') => { const e = document.getElementById('auto'); if (e) e.innerHTML = `<div class="big ${c}">${esc(t)}</div>${sub ? `<p>${esc(sub)}</p>` : ''}`; };
  while (id === autoId) {
    let l = null;
    try {
      say('Ищу адаптер…', 'warn', 'Подключите iPhone к сети Wi-Fi адаптера. Обычно она называется WiFi_OBDII.');
      l = await new WifiLink().open();
      if (id !== autoId) return l.close();
      link = l; elm = new Elm(l); say('Адаптер найден, узнаю машину…', 'warn');
      const x = await identify(elm);
      if (id !== autoId) return;
      if (x.car) {
        say(x.car, 'ok', `Подключено.${x.volt == null ? '' : ' Напряжение ' + fmt(x.volt) + ' В.'}`); document.getElementById('go').disabled = false;
        if (window.OBD_AUTORUN) start(false);
        return;
      }
      say('Адаптер подключён, машина молчит', 'warn', 'Включите зажигание. Повторю сам.');
    } catch (e) { if (id !== autoId) return; }
    if (l) l.close(); link = elm = null;
    await new Promise(z => setTimeout(z, 2500));
  }
}
function show(html) { $app.innerHTML = (demo ? '<div class="demo">Демо: это не ваша машина</div>' : '') + html; scrollTo(0, 0); }
const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
const btn = (id, t, c = '') => `<button id="${id}" class="${c}">${t}</button>`;
const nice = d => new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function errText(e) {
  if (e instanceof ScanError) return e.message;
  if (e && e.name === 'NotFoundError') return 'Адаптер не выбран';
  return 'Не удалось подключиться: ' + (e && e.message || e || 'неизвестная ошибка') + '. Закройте другие программы для OBD, выньте и вставьте адаптер';
}
function drop() { live = false; autoId++; if (link) { link.onClose = null; link.close && link.close(); } link = elm = null; if (wake) { wake.release && wake.release().catch(() => {}); wake = null; } }

function home(msg = '') {
  drop(); demo = false;
  const ble = !!navigator.bluetooth || !!native, h = store.get();
  show(`<h1>Проверка автомобиля</h1><p class="dim">Haval F7x, Cadillac Escalade и другие машины с CAN</p>
  ${msg ? `<div class="card"><p class="bad"><b>${esc(msg)}</b></p></div>` : ''}
  ${ble ? '' : `<div class="card"><div class="big warn">Откройте страницу в Bluefy</div><p>Safari на iPhone не умеет подключаться к адаптеру.</p>
   <ol><li>Установите из App Store бесплатный браузер Bluefy.</li><li>Откройте в нём этот же адрес.</li><li>Разрешите Bluetooth.</li></ol>${btn('copy', 'Скопировать адрес', 'alt')}</div>`}
  ${native ? '<div class="card" id="auto" aria-live="polite"></div>' : ''}
  <div class="card"><ol><li>Остановитесь и поставьте машину на стояночный тормоз.</li><li>Вставьте адаптер в разъём OBD под рулём.</li>
  <li>Включите зажигание. <b>Двигатель не заводите.</b></li><li>${native ? 'В настройках iPhone выберите сеть Wi-Fi адаптера. Сообщение «Без интернета» нормально.' : 'Включите Bluetooth. В настройках iPhone адаптер сопрягать не нужно.'}</li></ol></div>
  ${btn('go', 'Проверить машину')}${btn('adapter', 'Проверить только адаптер', 'alt')}${btn('demo', 'Демо: Haval', 'alt')}${btn('demo2', 'Демо: Escalade', 'alt')}
  ${h.length ? '<h2>Прошлые проверки</h2>' + h.map((r, i) => `<button class="alt" data-h="${i}">${esc(nice(r.date))}: ${esc(verdict(r).short)}</button>`).join('') : ''}
  <p class="dim">Проверка только читает данные. Стирание ошибок запускается отдельно и с подтверждением. ${native ? 'Нужен адаптер ELM327 Wi-Fi.' : 'Нужен адаптер Bluetooth 4.0 (BLE).'}</p>`);
  document.getElementById('go').disabled = document.getElementById('adapter').disabled = !ble;
  if (native) { document.getElementById('go').disabled = true; autoConnect(); }
  on('adapter', adapterView);
  on('go', () => start(false)); on('demo', () => start(true)); on('demo2', () => start(true, true));
  on('copy', async () => { try { await navigator.clipboard.writeText(location.href); document.getElementById('copy').textContent = 'Скопировано'; } catch { prompt('Адрес страницы', location.href); } });
  document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => result(h[+b.dataset.h], h[+b.dataset.h + 1], true));
}
const STEPS = { adapter: 'Проверяю адаптер и аккумулятор', car: 'Связываюсь с машиной', obd: 'Читаю стандартные ошибки', find: 'Ищу все блоки машины', read: 'Читаю ошибки каждого блока' };
function scanUi() {
  show(`<h1>Идёт проверка</h1><div class="card">${Object.entries(STEPS).map(([k, t]) => `<div class="row" id="s-${k}"><span>${t}</span><b class="dim">ждёт</b></div>`).join('')}
  <div class="bar"><i id="bar"></i></div><p class="dim" id="note" aria-live="polite">Обычно занимает несколько минут</p></div>
  <div class="card"><b>Не выключайте зажигание и не закрывайте эту страницу.</b> Экран должен гореть.</div>${btn('stop', 'Остановить', 'alt')}`);
  on('stop', () => { ctl.stop = true; document.getElementById('stop').disabled = true; });
  const mark = (k, t, c) => { const e = document.querySelector(`#s-${k} b`); if (e) { e.textContent = t; e.className = c; } };
  return { step: k => { mark(k, 'сейчас', 'warn'); }, done: k => mark(k, 'готово', 'ok'),
    progress: (x, n) => { const b = document.getElementById('bar'); if (b) { b.style.width = Math.round(x * 100) + '%'; document.getElementById('note').textContent = `Этап выполнен на ${Math.round(x * 100)} %. Найдено блоков: ${n}`; } } };
}
async function openLink() {
  if (native) return new WifiLink().open();
  try { for (const d of await navigator.bluetooth.getDevices()) try { return await new BleLink().open(d); } catch {} } catch {}
  return new BleLink().open();
}
async function start(isDemo, gm) {
  if (!isDemo && native && link && elm && !elm.dead) { autoId++; live = false; } else drop(); demo = isDemo; ctl = isDemo ? { listenMs: 50 } : {};
  try { if (isDemo) link = new FakeCar({ gm: !!gm }); else if (!link) link = await openLink(); } catch (e) { return home(errText(e)); }
  elm = new Elm(link);
  try { wake = await navigator.wakeLock.request('screen'); } catch {}
  const rep = newReport(), ui = scanUi();
  try { await fullScan(elm, rep, ui, ctl); } catch (e) { rep.fails.push(errText(e)); }
  rep.demo = isDemo; rep.log = journal(elm);
  if (!rep.obd) return home(rep.fails[0]);
  const prev = store.get().find(r => r.vin && r.vin === rep.vin);
  if (!isDemo) store.add(rep);
  result(rep, prev, false);
}
function collect(r) { // один код в одном блоке показываем один раз
  const out = [];
  for (const b of r.blocks) for (const c of b.codes) if (c.fault) out.push({ code: c.code, now: c.now, conf: c.conf, gm: c.gm, where: title(b), req: b.req });
  for (const [k, conf] of [['saved', true], ['pending', false], ['permanent', true]]) for (const c of (r.obd ? r.obd[k].codes : []))
    if (!out.some(x => x.code.slice(0, 5) === c.code)) out.push({ code: c.code, now: null, conf, gm: r.gm, where: c.id === '7E9' || c.id === '7EA' ? 'Коробка передач' : c.id === '7E8' ? 'Двигатель' : 'Блок ' + c.id, req: '' });
  return out.map(x => ({ ...x, ...advise(x.code) })).sort((a, b) => b.level - a.level || (b.now === true) - (a.now === true));
}
const title = b => notes.get('blocks')[b.req] || b.name || blockName(b.req);
const blockName = q => ({ '7E0': 'Двигатель', '7E1': 'Коробка передач', '7E2': 'Коробка передач', '241': 'Кузов (BCM)', '243': 'Тормоза (ABS)', '247': 'Подушки безопасности', '24B': 'Передняя камера' }[q] || 'Блок ' + q);
function verdict(r) {
  const f = collect(r), top = Math.max(0, ...f.map(x => x.level)), full = isComplete(r);
  const n = f.length, w = n % 10 === 1 && n % 100 !== 11 ? 'ошибка' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'ошибки' : 'ошибок';
  const tail = full ? '' : ', проверка неполная';
  if (top === 3) return { cls: 'bad', head: 'Не заводите и не продолжайте поездку', short: `${n} ${w}, опасно` + tail, n, full };
  if (n) return { cls: top === 2 ? 'bad' : 'warn', head: top === 2 ? 'Нужна проверка до дальней поездки' : 'Есть ошибки, запланируйте проверку', short: `${n} ${w}` + tail, n, full };
  return full ? { cls: 'ok', head: 'Ошибок в прочитанных блоках нет', short: 'ошибок нет', n, full } : { cls: 'warn', head: 'Проверка неполная', short: 'проверка неполная', n, full };
}
function voltNote(v) {
  if (v == null) return ['не прочитано', 'dim'];
  return v < 11.8 ? ['сильно разряжен, зарядите', 'bad'] : v < 12.2 ? ['подразряжен', 'warn'] : v > 15 ? ['слишком высокое', 'bad'] : ['в норме', 'ok'];
}
function errCard(x) {
  const e = explain(x.code, x.gm), st = x.now ? 'есть сейчас' : x.conf ? 'сохранена, сейчас не подтверждена' : 'ещё не подтверждена';
  return `<div class="card"><div class="${x.level > 1 ? 'bad' : 'warn'}"><b>${x.level === 1 && !isStd(x.code) ? 'Важность неизвестна' : ['', 'Проверьте', 'Важно', 'Опасно'][x.level]}</b></div>
  <div class="big">${esc(e.title)}</div>${e.sub ? `<p>Характер: ${esc(e.sub)}.</p>` : ''}
  <p class="dim"><span class="code">${esc(x.code)}</span>, ${esc(x.where)}, ${st}</p>
  <details><summary>Что делать</summary><ol>${x.steps.map(s => `<li>${s}</li>`).join('')}</ol>${e.en ? `<p class="dim">${esc(e.en)}</p>` : ''}
  <button class="alt" data-note="${esc(x.code)}">${e.own ? 'Изменить расшифровку' : 'Вписать свою расшифровку'}</button></details></div>`;
}
function plan(r, f) {
  const out = [];
  if (f.some(x => x.level === 3)) out.push('Не заводите двигатель. Начните с карточки «Опасно».');
  if (r.volt != null && r.volt < 12.2) out.push('Зарядите и проверьте аккумулятор: от просадки появляются ложные ошибки.');
  if (r.missed.length) out.push('Нажмите «Дочитать пропущенное».');
  if (r.fails.length || !r.finished) out.push('Повторите проверку: часть данных не прочитана.');
  else if (r.blocks.some(b => !b.ok)) out.push('Непрочитанные блоки проверьте сканером в сервисе.');
  if (f.length) out.push('Сохраните отчёт до стирания ошибок.', 'Пройдите шаги в карточках сверху вниз.', 'После ремонта сотрите ошибки, проедьте и проверьте ещё раз.');
  else if (isComplete(r)) out.push('Заведите двигатель и посмотрите живые показатели.');
  return out;
}
function result(r, prev, old) {
  const f = collect(r), v = verdict(r), [vt, vc] = voltNote(r.volt), can = !old && elm && !elm.dead;
  const was = prev ? new Set(collect(prev).map(x => x.code)) : null, now = new Set(f.map(x => x.code));
  const added = was ? [...now].filter(c => !was.has(c)) : [], gone = was && v.full && isComplete(prev) ? [...was].filter(c => !now.has(c)) : [];
  demo = !!r.demo; r.missed = r.missed || []; r.lost = r.lost || [];
  const rest = r.blocks.reduce((n, b) => n + b.codes.filter(c => !c.fault).length, 0), retry = can && r.finished && !r.fails.length && !v.full;
  show(`<h1>${old ? 'Проверка ' + esc(nice(r.date)) : 'Результат'}</h1>${r.car ? `<p class="dim">${esc(r.car)}</p>` : ''}
  <div class="card"><div class="big ${v.cls}">${v.head}</div><p>Найдено ошибок: ${v.n}. Прочитано блоков: ${r.blocks.filter(b => b.ok).length} из ${r.blocks.length}.${rest ? ` Неактивных записей: ${rest}.` : ''}</p>${r.cleared ? '<p class="dim">Показано состояние после стирания.</p>' : ''}
  ${v.full ? '' : `<p class="warn"><b>Прочитано не всё.</b> ${esc(r.fails[0] || (r.missed.length ? 'Сбой связи на адресах: ' + r.missed.map(m => m.a).join(', ') : r.lost.length ? 'Блоки ответили только на общий запрос: ' + r.lost.join(', ') : r.blocks.length ? 'Часть блоков не отдала коды' : 'Блоки не найдены'))}.</p>`}</div>
  <h2>Что делать сейчас</h2><div class="card"><ol>${plan(r, f).map(x => `<li>${x}</li>`).join('')}</ol></div>
  ${f.length ? '<h2>Ошибки</h2>' + f.map(errCard).join('') : ''}
  ${was && (added.length || gone.length) ? `<h2>С прошлой проверки</h2><div class="card">${added.length ? `<p>Появились: <span class="code">${esc(added.join(', '))}</span></p>` : ''}${gone.length ? `<p>Исчезли: <span class="code">${esc(gone.join(', '))}</span></p>` : ''}</div>` : ''}
  <h2>Состояние</h2><div class="card"><div class="row"><span>Напряжение у разъёма</span><b class="${vc}">${r.volt == null ? '' : fmt(r.volt) + '\u00a0В, '}${vt}</b></div>
  ${r.ready ? `<div class="row"><span>Лампа Check Engine</span><b class="${r.ready.lamp ? 'bad' : 'ok'}">${r.ready.lamp ? 'включена' : 'выключена'}</b></div>` : ''}
  ${Object.entries(r.values).filter(([p]) => !['0C', '0D', '04', '11', '1F'].includes(p)).map(([p, x]) => row(p, x)).join('')}</div>
  ${r.frame.code ? `<h2>Когда появилась ${esc(r.frame.code)}</h2><div class="card">${Object.entries(r.frame).filter(([k]) => F[k]).map(([p, x]) => row(p, x)).join('')}</div>` : ''}
  <h2>Блоки машины</h2>${r.blocks.map((b, i) => `<button class="alt pick" data-b="${i}"><span>${esc(title(b))}</span><span class="${b.ok ? (b.codes.some(c => c.fault) ? 'warn' : 'ok') : 'bad'}">${b.ok ? 'ошибок: ' + b.codes.filter(c => c.fault).length : 'не прочитан'}</span></button>`).join('') || '<div class="card">Блоки не найдены</div>'}
  <div class="card">  ${r.ready ? `<details><summary>Самопроверка систем</summary>${r.ready.tests.map(t => `<div class="row"><span>${t[0]}</span><b class="${t[1] ? 'ok' : 'warn'}">${t[1] ? 'пройдена' : 'не завершена'}</b></div>`).join('')}</details>` : ''}
  <details><summary>Технические сведения</summary><p class="dim">VIN: ${esc(r.vin || 'не прочитан')}<br>Адаптер: ${esc(r.adapter)}<br>Не опрошены занятые адреса: ${esc((r.busy || []).join(', ') || 'нет')}</p>${r.fails.map(x => `<p class="bad">${esc(x)}</p>`).join('')}</details></div>
  ${retry ? btn('retry', 'Дочитать пропущенное') : ''}${btn('share', 'Сохранить или отправить отчёт')}${r.log ? btn('log', 'Технический журнал', 'alt') : ''}${can ? btn('live', 'Живые показатели', 'alt') + btn('bat', 'Аккумулятор и генератор', 'alt') : ''}
  ${can && clearable(r) ? btn('clear', 'Стереть ошибки', 'del') : ''}${btn('home', old ? 'Назад' : 'Закончить', 'alt')}<div id="extra"></div>
  <p class="dim">Молчащие и закрытые блоки программа не видит.${r.gm ? ' У Escalade часть кузовной электроники подключена к отдельной однопроводной шине, обычный ELM327 её не читает.' : ''} Советы общие и не заменяют осмотр в сервисе.</p>`);
  on('home', () => home()); on('share', () => share(r)); on('live', () => liveView(r, prev)); on('bat', () => batteryView(r, prev)); on('clear', () => confirmClear(r));
  on('log', () => copyBox('Технический журнал', r.log));
  on('retry', () => work('Дочитываю пропущенное', r, ui => retryFailed(elm, r, ui), () => result(r, prev, false)));
  document.querySelectorAll('[data-b]').forEach(x => x.onclick = () => blockView(r, r.blocks[+x.dataset.b], () => result(r, prev, old), can));
  bindNotes(() => result(r, prev, old));
}
const clearable = r => r.blocks.some(b => b.ok && b.codes.length) || !!(r.obd && (r.obd.saved.codes.length || r.obd.pending.codes.length));
function bindNotes(redraw) {
  document.querySelectorAll('[data-note]').forEach(x => x.onclick = () => {
    const c = x.dataset.note, v = prompt('Что означает код ' + c + '? Пустая строка удалит запись', notes.get('codes')[c] || '');
    if (v !== null) { const y = scrollY; notes.set('codes', c, v); redraw(); scrollTo(0, y); } });
}
async function work(name, r, f, next) {
  show(`<h1>${name}</h1><div class="card"><div class="bar"><i id="bar"></i></div><p>Не выключайте зажигание.</p></div>`);
  let x; try { x = await f({ progress: p => { const b = document.getElementById('bar'); if (b) b.style.width = p * 100 + '%'; } }); }
  catch (e) { r.log = journal(elm); show(`<h1>Не завершено</h1><div class="card"><p class="bad"><b>${esc(errText(e))}</b></p><p>Запустите проверку заново, чтобы увидеть точное состояние.</p></div>${btn('home', 'В начало')}`); return on('home', () => home()); }
  r.log = journal(elm); next(x);
}
const BITS = [[1, 'есть сейчас'], [4, 'ожидает подтверждения'], [8, 'подтверждена'], [32, 'была после стирания'], [128, 'просит включить лампу']];
function blockView(r, b, back, can) {
  const again = () => blockView(r, b, back, can);
  show(`<h1>${esc(title(b))}</h1><div class="card"><div class="row"><span>Адрес</span><b class="code">${esc(b.req)}/${esc(b.res)}</b></div>
  ${b.name ? `<div class="row"><span>Имя в блоке</span><b>${esc(b.name)}</b></div>` : ''}${b.part ? `<div class="row"><span>Номер детали</span><b>${esc(b.part)}</b></div>` : ''}${b.soft ? `<div class="row"><span>Версия программы</span><b>${esc(b.soft)}</b></div>` : ''}</div>
  ${btn('name', 'Назвать блок по-своему', 'alt')}<h2>Все записи: ${b.codes.length}</h2>
  ${!b.ok ? `<div class="card bad"><b>Блок не прочитан:</b> ${esc(b.why)}</div>` : !b.codes.length ? '<div class="card ok"><b>Записей нет</b></div>' : b.codes.map(c => { const e = explain(c.code, c.gm);
    return `<div class="card"><div class="${c.fault ? 'warn' : 'dim'}"><b>${c.fault ? 'Ошибка' : 'Неактивная запись'}</b></div><div class="big">${esc(e.title)}</div>${e.sub ? `<p>Характер: ${esc(e.sub)}.</p>` : ''}
    <p class="dim"><span class="code">${esc(c.code)}</span>, статус ${hx(c.st)}: ${(c.gm ? [[2, 'есть сейчас'], [16, 'сохранена'], [128, 'просит включить лампу']] : BITS).filter(x => c.st & x[0]).map(x => x[1]).join(', ') || 'проверка ещё не пройдена'}</p><button class="alt" data-note="${esc(c.code)}">${e.own ? 'Изменить расшифровку' : 'Вписать свою расшифровку'}</button></div>`; }).join('')}
  ${can ? btn('re', 'Перечитать блок', 'alt') : ''}${can && b.ok && b.codes.length ? btn('del', 'Стереть только этот блок', 'del') : ''}${btn('back', 'Назад')}`);
  on('back', back); bindNotes(again);
  on('name', () => { const v = prompt('Название блока. Пустая строка вернёт прежнее', title(b)); if (v !== null) { notes.set('blocks', b.req, v); again(); } });
  on('re', () => work('Перечитываю блок', r, () => rereadBlock(elm, b), again));
  on('del', () => confirmClear(r, b.req));
}
async function adapterView() {
  drop(); demo = false; let x;
  try { link = await openLink(); elm = new Elm(link); show('<h1>Проверяю адаптер</h1><div class="card">Несколько секунд…</div>'); x = await checkAdapter(elm); } catch (e) { return home(errText(e)); }
  const ok = !x.missing.length, [t, c] = voltNote(x.volt); drop();
  show(`<h1>Адаптер</h1><div class="card"><div class="big ${ok ? 'ok' : 'bad'}">${ok ? 'Нужные команды поддерживает' : 'Не подходит для полной проверки'}</div>
  <p>${ok ? 'Можно проверять машину. Некоторые копии отвечают «да» на всё, поэтому окончательно адаптер покажет себя при чтении блоков.' : 'Прочитает только стандартные ошибки. Для всех блоков нужен адаптер с полной поддержкой ELM327 1.4 или новее.'}</p>
  <div class="row"><span>Версия</span><b>${esc(x.name)}</b></div><div class="row"><span>Напряжение</span><b class="${c}">${x.volt == null ? '' : fmt(x.volt) + '\u00a0В, '}${t}</b></div>${ok ? '' : `<p class="dim">Не понимает: ${esc(x.missing.join(', '))}</p>`}</div>${btn('home', 'В начало')}`);
  on('home', () => home());
}
const fmt = x => Number(x).toLocaleString('ru-RU', { maximumFractionDigits: 1 });
function judge(p, x, run) {
  if (p === '05') return x >= 110 ? 'bad' : x >= 104 ? 'warn' : '';
  if (p === '06' || p === '07') return Math.abs(x) > 25 ? 'bad' : Math.abs(x) > 12 ? 'warn' : '';
  if (p === '42') return x > 15 || (run && x < 12) ? 'bad' : run && x < 13 ? 'warn' : '';
  if (p === '5C') return x >= 135 ? 'bad' : x >= 125 ? 'warn' : '';
  return '';
}
const row = (p, x, run) => `<div class="row"><span>${F[p][0]}</span><b class="${judge(p, x, run)}">${fmt(x)}\u00a0${F[p][1]}</b></div>`;
function text(r) {
  const f = collect(r), v = verdict(r);
  return [`${r.car || 'Автомобиль'}, проверка ${nice(r.date)}${r.demo ? ' (ДЕМО)' : ''}`, v.head + (v.full ? '' : '. ПРОВЕРКА НЕПОЛНАЯ'), `VIN: ${r.vin ? '…' + r.vin.slice(-4) : 'не прочитан'}. Напряжение: ${r.volt ?? '-'} В`, '',
    ...f.map(x => { const e = explain(x.code, x.gm); return `${x.code} (${x.where}): ${e.title}${e.sub ? ', ' + e.sub : ''}`; }), '', 'Блоки:',
    ...r.blocks.map(b => `${b.req}/${b.res} ${title(b)}: ${b.ok ? 'ошибок ' + b.codes.filter(c => c.fault).length + (b.codes.length ? '; все записи: ' + b.codes.map(c => c.code + ' [' + hx(c.st) + ']').join(', ') : '') : 'не прочитан, ' + b.why}`), ...r.fails.map(x => 'Сбой: ' + x), ...(r.missed || []).map(m => 'Сбой на адресе ' + m.a + ': ' + m.why), ...(r.lost || []).map(i => 'Ответил только на общий запрос: ' + i)].join('\n');
}
async function share(r) {
  return copyBox('Проверка автомобиля', text(r));
}
async function copyBox(name, t) {
  if (native) return native.postMessage({ op: 'share', data: t });
  if (navigator.share) try { return await navigator.share({ title: name, text: t }); } catch (e) { if (e.name === 'AbortError') return; }
  document.getElementById('extra').innerHTML = `<div class="card"><p>Скопируйте текст:</p><textarea readonly>${esc(t)}</textarea></div>`;
  const a = document.querySelector('textarea'); a.scrollIntoView(); a.select();
}
async function liveView(r, prev) {
  live = true;
  show(`<h1>Живые показатели</h1><div class="card"><p>Можно завести двигатель на улице или в проветриваемом месте. Не смотрите на экран во время движения.</p></div>
  <div class="card" id="lv" aria-live="off">Читаю…</div><p class="dim">Оранжевый цвет: присмотритесь. Красный: выходит за обычные пределы.</p>${btn('back', 'Назад к результату', 'alt')}`);
  on('back', () => { live = false; document.getElementById('back').disabled = true; });
  let err = '';
  try {
    await functional(elm); const sup = await supported(elm), list = Object.keys(F).filter(p => sup.has(p));
    while (live) {
      const v = {}; for (const p of list) { if (!live) break; const x = await pid(elm, p); if (x !== null) v[p] = x; }
      const box = document.getElementById('lv'); if (!box || !live) break;
      const hot = v['05'] >= 110 ? '<p class="bad"><b>Перегрев. Остановитесь и заглушите двигатель.</b></p>' : '';
      box.innerHTML = hot + (Object.entries(v).map(([p, x]) => row(p, x, v['0C'] > 0)).join('') || 'Нет данных');
      await new Promise(z => setTimeout(z, 300));
    }
  } catch (e) { err = errText(e); }
  if (err) home(err); else if (elm) result(r, prev, false);
}
async function batteryView(r, prev) {
  live = true;
  show(`<h1>Аккумулятор и генератор</h1><div class="card"><ol><li>Подождите, пока появится напряжение в покое.</li><li>Поставьте селектор в P и заведите двигатель.</li><li>Подождите 20 секунд.</li></ol></div><div class="card" id="bt" aria-live="polite">Измеряю…</div>
  <p class="dim">Адаптер измеряет несколько раз в секунду и может пропустить самую глубокую просадку. Генератор с умным управлением временами даёт меньше 13,2 В и при исправной зарядке.</p>${btn('back', 'Назад к результату', 'alt')}`);
  on('back', () => { live = false; document.getElementById('back').disabled = true; });
  const s = { rest: null, min: null, run: null, n: 0 }; let err = '';
  const line = (t, v, bad, warn, good) => `<div class="row"><span>${t}</span><b class="${v == null ? 'dim' : bad(v) ? 'bad' : warn(v) ? 'warn' : 'ok'}">${v == null ? 'ещё нет' : fmt(v) + '\u00a0В, ' + (bad(v) ? 'плохо' : warn(v) ? 'проверьте' : good)}</b></div>`;
  try {
    await functional(elm);
    while (live) {
      batteryStep(s, await voltage(elm), await pid(elm, '0C'));
      const box = document.getElementById('bt'); if (!box || !live) break;
      box.innerHTML = line('В покое', s.rest, v => v < 11.8, v => v < 12.2, 'норма') + line('При пуске', s.min, v => v < 9, v => v < 9.6, 'норма') + line('Зарядка', s.n > 5 ? s.run : null, v => v < 12.6 || v > 15.2, v => v < 13.2, 'норма');
    }
  } catch (e) { err = errText(e) + '. При пуске адаптер мог перезагрузиться: подключитесь ещё раз'; }
  if (err) home(err); else if (elm) result(r, prev, false);
}
function confirmClear(r, only) {
  const list = r.blocks.filter(b => b.ok && b.codes.length && (!only || b.req === only)), std = !only && (r.obd.saved.codes.length || r.obd.pending.codes.length);
  const back = () => result(r, null, false);
  show(`<h1>Стереть ошибки?</h1><h2>Где стереть</h2><div class="card">${list.map(b => `<label class="chk"><input type="checkbox" class="t" value="${esc(b.req)}" ${only ? 'checked' : ''}><span>${esc(title(b))}<br><span class="dim">записей: ${b.codes.length}, из них ошибок: ${b.codes.filter(c => c.fault).length}</span></span></label>`).join('')}
  ${std ? '<label class="chk"><input type="checkbox" class="t" value="OBD"><span>Стандартные коды<br><span class="dim">общая команда для двигателя и коробки</span></span></label>' : ''}</div>${only ? '' : btn('all', 'Выбрать всё', 'alt')}
  <h2>Важно знать</h2><div class="card"><ol><li>Причина не исчезнет: неисправность вернёт код.</li><li>Пропадут данные о моменте ошибки. Сервису они нужны.</li><li>Самопроверка систем начнётся заново.</li><li>Ошибки тормозов, руля и подушек сначала покажите мастеру.</li></ol></div>
  <div class="card"><label class="chk"><input type="checkbox" id="c1"><span>Отчёт сохранён</span></label><label class="chk"><input type="checkbox" id="c2"><span>Машина стоит, двигатель заглушен, зажигание включено</span></label></div>
  ${btn('share', 'Сохранить отчёт', 'alt')}${btn('yes', 'Стереть выбранное', 'del')}${btn('no', 'Не стирать')}<div id="extra"></div>`);
  const y = document.getElementById('yes'), a = document.getElementById('c1'), b = document.getElementById('c2'), ts = [...document.querySelectorAll('.t')];
  const upd = () => { y.disabled = !(a.checked && b.checked && ts.some(t => t.checked)); };
  upd(); [a, b, ...ts].forEach(e => e.onchange = upd);
  on('all', () => { ts.forEach(t => t.checked = true); upd(); }); on('share', () => share(r)); on('no', back);
  on('yes', () => { const v = ts.filter(t => t.checked).map(t => t.value); work('Стираю и проверяю заново', r, ui => clearSelected(elm, r, ui, v.filter(q => q !== 'OBD'), v.includes('OBD')), x => cleared(r, x)); });
}
function cleared(r, x) {
  const codes = r.obd.saved.codes.concat(r.obd.pending.codes), obdBad = x.obdAsked && (!x.obdDone || codes.length || !r.obd.saved.ok || !r.obd.pending.ok);
  const good = !obdBad && x.blocks.every(b => b.done && b.after && !b.after.length);
  const say = b => !b.done ? ['не стёрлись: ' + b.why, 'bad'] : !b.after ? ['не удалось перепроверить', 'bad'] : b.after.length ? ['вернулись: ' + b.after.join(', '), 'bad'] : ['чисто', 'ok'];
  show(`<h1>${good ? 'Выбранное стёрто' : 'Стёрто не всё'}</h1><div class="card">${x.blocks.map(b => `<div class="row"><span>${esc(title(r.blocks.find(y => y.req === b.req)))}</span><b class="${say(b)[1]}">${esc(say(b)[0])}</b></div>`).join('')}
  ${x.obdAsked ? `<div class="row"><span>Стандартные коды</span><b class="${obdBad ? 'bad' : 'ok'}">${!x.obdDone ? 'машина не подтвердила стирание' : codes.length ? 'вернулись: ' + esc(codes.map(c => c.code).join(', ')) : obdBad ? 'не удалось перепроверить' : 'чисто'}</b></div>` : ''}</div>
  <h2>Что делать дальше</h2><div class="card"><ol>${good ? '' : '<li>Код, который вернулся сразу, означает неисправность, которая есть сейчас. Начните ремонт с неё.</li>'}<li>Выключите зажигание на минуту и заведите двигатель.</li><li>Проедьте в обычном режиме, если тормоза, руль и лампы в порядке.</li><li>Проверьте машину ещё раз.</li></ol></div>${btn('res', 'Что осталось')}${btn('again', 'Проверить всё заново', 'alt')}${btn('home', 'Закончить', 'alt')}`);
  on('res', () => result(r, null, false)); on('home', () => home()); on('again', () => start(demo));
}
home();
