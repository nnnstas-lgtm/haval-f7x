const $app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get() { try { return JSON.parse(localStorage.getItem('haval') || '[]').map(r => ({ clears: [], ...r, missed: r.missed || [], lost: r.lost || [] })); } catch { return []; } },
  save(r) { try { localStorage.setItem('haval', JSON.stringify([r, ...this.get().filter(x => x.date !== r.date).map(({ log, ...x }) => x)].slice(0, 20))); } catch {} } };
const notes = { get(k) { try { return JSON.parse(localStorage.getItem('haval_' + k) || '{}'); } catch { return {}; } },
  set(k, id, v) { const o = this.get(k); if (v.trim()) o[id] = v.trim().slice(0, 120); else delete o[id]; try { localStorage.setItem('haval_' + k, JSON.stringify(o)); } catch {} } };
const SERVICES = ['fff0', 'ffe0', '18f0', 'ffb0'].map(x => `0000${x}-0000-1000-8000-00805f9b34fb`)
  .concat('e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455');
let elm = null, link = null, demo = false, ctl = {}, live = false, wake = null, watch = null, saved = null;

class BleLink {
  async open(known) {
    this.dev = BleLink.last = known || await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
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
// Приложение для iPhone отдаёт странице соединение с адаптером Wi-Fi и сохраняет отчёты в файлы.
const native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.obd;
let nativeLink = null;
window.obdEvent = (type, data) => {
  if (type === 'saved' || type === 'unsaved') { saved = { ok: type === 'saved', text: data }; return showSaved(); }
  const l = nativeLink; if (!l) return;
  if (type === 'open') l.ok && l.ok(l);
  else if (type === 'data') l.onData && l.onData(data);
  else if (type === 'close') { nativeLink = null; if (l.ok) l.fail(new ScanError('Адаптер Wi-Fi не найден')); else l.onClose && l.onClose(); }
};
class WifiLink {
  open() {
    nativeLink = this;
    return new Promise((ok, fail) => { const end = f => x => { clearTimeout(t); this.ok = this.fail = null; f(x); };
      const t = setTimeout(() => { this.close(); if (this.fail) this.fail(new ScanError('Адаптер Wi-Fi не найден')); }, 5000);
      this.ok = end(ok); this.fail = end(fail); native.postMessage({ op: 'open' }); });
  }
  async write(s) { native.postMessage({ op: 'write', data: s }); }
  close() { if (nativeLink === this) { nativeLink = null; native.postMessage({ op: 'close' }); } }
}
const HOW = 'Тормоз не нажимайте. Haval: нажмите кнопку START/STOP два раза. Escalade: удерживайте кнопку дольше 5 секунд.';
// В приложении всё начинается само: нашёл адаптер, узнал машину, проверил. Уже проверенную машину заново сам не гоняет.
let autoId = 0, fresh = true, stopped = false, lastVin = '';
async function autoConnect() {
  const id = ++autoId, say = (t, c, sub = '') => { const e = $('auto'); if (e) e.innerHTML = `<div class="big ${c}">${esc(t)}</div>${sub ? `<p>${esc(sub)}</p>` : ''}`; };
  for (let n = 0; id === autoId; n++) {
    let l = null;
    try {
      say('Ищу адаптер…', 'warn', n < 3 ? 'Когда iPhone окажется в сети Wi-Fi адаптера, проверка начнётся сама.' : 'Пока не нахожу. Проверьте, что адаптер вставлен, а в настройках iPhone выбрана его сеть Wi-Fi. Затем откройте «Настройки», «Конфиденциальность», «Локальная сеть» и включите «Проверка авто».');
      l = await new WifiLink().open();
      if (id !== autoId) return l.close();
      link = l; elm = new Elm(l);
      if (fresh) return start(false);
      say('Адаптер найден, узнаю машину…', 'warn');
      const x = await identify(elm);
      if (id !== autoId) return;
      if (x.car) {
        if (x.vin && x.vin !== lastVin && !stopped) return start(false);
        say(x.car, 'ok', `Подключено.${x.volt == null ? '' : ' Напряжение ' + fmt(x.volt) + ' В.'}`); $('go').hidden = false;
        return;
      }
      say('Адаптер подключён, машина молчит', 'warn', 'Включите зажигание. ' + HOW);
    } catch (e) { if (id !== autoId) return; }
    if (l) l.close(); link = elm = null;
    await pause(2500);
  }
}
function show(html) { $app.innerHTML = (demo ? '<div class="demo">Демо: это не ваша машина</div>' : '') + html; scrollTo(0, 0); }
const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
const btn = (id, t, c = '') => `<button id="${id}" class="${c}">${t}</button>`;
const nice = d => new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function errText(e) {
  if (e instanceof ScanError) return e.message;
  if (e && e.name === 'NotFoundError') return 'Адаптер не выбран';
  return 'Не удалось подключиться: ' + (e && e.message || e || 'неизвестная ошибка') + '. Закройте другие программы для OBD, выньте и вставьте адаптер';
}
function drop() {
  live = false; autoId++; if (watch) { watch.stop = true; watch = null; }
  if (link) { link.onClose = null; link.close && link.close(); } link = elm = null;
  if (wake) { wake.release && wake.release().catch(() => {}); wake = null; }
}
// Перед любым действием с машиной дожидается, пока фоновый замер отпустит адаптер.
async function go(f) { document.querySelectorAll('button').forEach(b => b.disabled = true); const w = watch; if (w) { w.stop = true; await w.over; } f(); }

function home(msg = '') {
  drop(); demo = false;
  const ble = !!navigator.bluetooth || !!native, h = store.get();
  show(`<h1>Проверка автомобиля</h1><p class="dim">Haval F7x, Cadillac Escalade и другие машины с CAN</p>
  ${msg ? `<div class="card"><p class="bad"><b>${esc(msg)}</b></p></div>` : ''}
  ${ble ? '' : `<div class="card"><div class="big warn">Откройте страницу в Bluefy</div><p>Safari на iPhone не умеет подключаться к адаптеру.</p>
   <ol><li>Установите из App Store бесплатный браузер Bluefy.</li><li>Откройте в нём этот же адрес.</li><li>Разрешите Bluetooth.</li></ol>${btn('copy', 'Скопировать адрес', 'alt')}</div>`}
  ${native ? '<div class="card" id="auto" aria-live="polite"></div>' : ''}
  <div class="card"><ol><li>Остановитесь, включите P и стояночный тормоз.</li><li>Вставьте адаптер в разъём OBD под рулём.</li>
  <li>Включите зажигание. <b>Двигатель не заводите.</b><br><span class="dim">${HOW}</span></li><li>${native ? 'В настройках iPhone выберите сеть Wi-Fi адаптера, обычно WiFi_OBDII. Сообщение «Без интернета» нормально.' : 'Включите Bluetooth. В настройках iPhone адаптер сопрягать не нужно.'}</li></ol></div>
  ${btn('go', 'Проверить машину')}${btn('adapter', 'Проверить только адаптер', 'alt')}${btn('demo', 'Демо: Haval', 'alt')}${btn('demo2', 'Демо: Escalade', 'alt')}
  ${h.length ? '<h2>Прошлые проверки</h2>' + h.map((r, i) => `<button class="alt" data-h="${i}">${esc(nice(r.date))}: ${esc(verdict(r).short)}</button>`).join('') : ''}
  <p class="dim">Проверка только читает данные. Стирание ошибок запускается отдельно и с подтверждением. ${native ? 'Нужен адаптер ELM327 Wi-Fi.' : 'Нужен адаптер Bluetooth 4.0 (BLE).'}</p>`);
  $('go').disabled = $('adapter').disabled = !ble;
  if (native) { $('go').hidden = true; autoConnect(); }
  on('adapter', adapterView);
  on('go', () => start(false)); on('demo', () => start(true)); on('demo2', () => start(true, true));
  on('copy', async () => { try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Скопировано'; } catch { prompt('Адрес страницы', location.href); } });
  document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { drop(); result(h[+b.dataset.h], true); });
}
const STEPS = { adapter: 'Проверяю адаптер и аккумулятор', car: 'Связываюсь с машиной', obd: 'Читаю стандартные ошибки', find: 'Ищу все блоки машины', read: 'Читаю ошибки каждого блока' };
const WAIT = { pick: ['Выберите адаптер в списке', 'Обычно он называется OBD, OBDII, V-LINK, Vgate или IOS.'], link: ['Связь пропала, подключаюсь снова', 'Не вынимайте адаптер и не выключайте зажигание.'],
  ignition: ['Включите зажигание', HOW + ' Дальше продолжу сам.'], engine: ['Заглушите двигатель', 'Зажигание оставьте включённым. Дальше продолжу сам.'] };
function scanUi() {
  show(`<h1>Идёт проверка</h1><p class="dim" id="car"></p><div class="card" id="ask" aria-live="assertive" hidden></div>
  <div class="card">${Object.entries(STEPS).map(([k, t]) => `<div class="row" id="s-${k}"><span>${t}</span><b class="dim">ждёт</b></div>`).join('')}
  <div class="bar"><i id="bar"></i></div><p class="dim" id="note" aria-live="polite">Обычно занимает несколько минут</p></div>
  <div class="card"><b>Не выключайте зажигание и не закрывайте программу.</b> Экран должен гореть. Отчёт появится сам.</div>${btn('stop', 'Остановить', 'alt')}`);
  on('stop', () => { ctl.stop = true; $('stop').disabled = true; $('stop').textContent = 'Останавливаю…'; });
  const mark = (k, t, c) => { const e = document.querySelector(`#s-${k} b`); if (e) { e.textContent = t; e.className = c; } }, note = t => { if ($('note')) $('note').textContent = t; };
  return { note, done: k => mark(k, 'готово', 'ok'), car: t => { if ($('car')) $('car').textContent = t; },
    step: k => { const ks = Object.keys(STEPS); ks.slice(ks.indexOf(k)).forEach(x => mark(x, 'ждёт', 'dim')); mark(k, 'сейчас', 'warn'); },
    wait: (why, x) => { const e = $('ask'), w = WAIT[why]; if (!e) return; if (x && x.car) $('car').textContent = x.car; e.hidden = !w; if (w) e.innerHTML = `<div class="big warn">${w[0]}</div><p>${w[1]}</p>`; },
    progress: (x, n) => { if ($('bar')) { $('bar').style.width = Math.round(x * 100) + '%'; note(`Этап выполнен на ${Math.round(x * 100)} %. Найдено блоков: ${n}`); } } };
}
async function openLink(again) {
  if (native) return new WifiLink().open();
  if (again && BleLink.last) return new BleLink().open(BleLink.last);
  try { for (const d of await navigator.bluetooth.getDevices()) try { return await new BleLink().open(d); } catch {} } catch {}
  return new BleLink().open();
}
async function start(isDemo, gm) {
  const have = !isDemo && native && link && elm && !elm.dead && !elm.hung; // приложение уже нашло адаптер
  if (have) autoId++; else drop();
  demo = isDemo; fresh = false; const my = ctl = isDemo ? { listenMs: 50, waitMs: 300 } : {}, ui = scanUi();
  if (!isDemo && !native) ui.wait('pick');
  const connect = async n => {
    if (have && !n) return elm;
    for (let i = 0; ; i++) try {
      stopIf(my); if (link) { link.onClose = null; link.close && link.close(); }
      link = isDemo ? scenario(new FakeCar({ gm: !!gm }), true) : await openLink(n > 0); ui.wait(''); return elm = new Elm(link);
    } catch (e) { if (!n || i > 3 || my.stop) throw e; await pause(2000); }
  };
  let rep;
  try {
    const first = await connect(0);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(x => wake = x, () => {});
    rep = await autoCheck(n => n ? connect(n) : first, ui, my);
  } catch (e) { return home(errText(e)); }
  stopped = !!my.stop; lastVin = rep.vin || lastVin; rep.demo = isDemo;
  if (!rep.obd) return home(rep.fails[0]);
  keep(rep); result(rep);
}
function collect(r) { // один код в одном блоке показываем один раз
  const out = [];
  for (const b of r.blocks) for (const c of b.codes) if (c.fault) out.push({ code: c.code, now: c.now, conf: c.conf, gm: c.gm, where: title(b), req: b.req });
  for (const [k, conf] of [['saved', true], ['pending', false], ['permanent', true]]) for (const c of (r.obd ? r.obd[k].codes : []))
    if (!out.some(x => x.code.slice(0, 5) === c.code)) out.push({ code: c.code, now: null, conf, perm: k === 'permanent', gm: r.gm, where: c.id === '7E9' || c.id === '7EA' ? 'Коробка передач' : c.id === '7E8' ? 'Двигатель' : 'Блок ' + c.id, req: '' });
  for (const c of r.engine ? r.engine.codes : []) if (!out.some(x => x.code.slice(0, 5) === c.code)) out.push({ code: c.code, now: null, conf: c.conf, gm: r.gm, where: AFTER, req: '' });
  return out.map(x => ({ ...x, haval: isHaval(r), ...advise(x.code, x.gm) })).sort((a, b) => b.level - a.level || (b.now === true) - (a.now === true));
}
const title = b => notes.get('blocks')[b.req] || b.name || blockName(b.req);
const blockName = q => ({ '7E0': 'Двигатель', '7E1': 'Коробка передач', '7E2': 'Коробка передач', '241': 'Кузов (BCM)', '243': 'Тормоза (ABS)', '247': 'Подушки безопасности', '24B': 'Передняя камера' }[q] || 'Блок ' + q);
function verdict(r) {
  const f = collect(r), top = Math.max(0, ...f.map(x => x.level)), full = isComplete(r);
  const n = f.length, w = n % 10 === 1 && n % 100 !== 11 ? 'ошибка' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'ошибки' : 'ошибок';
  const tail = full ? '' : ', проверка неполная';
  if (top === 3) return { cls: 'bad', head: 'Не заводите и не продолжайте поездку', short: `${n} ${w}, опасно` + tail, n, full, top };
  if (n) return { cls: top === 2 ? 'bad' : 'warn', head: top === 2 ? 'Нужна проверка до дальней поездки' : 'Есть ошибки, запланируйте проверку', short: `${n} ${w}` + tail, n, full, top };
  return full ? { cls: 'ok', head: 'Ошибок в прочитанных блоках нет', short: 'ошибок нет', n, full, top } : { cls: 'warn', head: 'Проверка неполная', short: 'проверка неполная', n, full, top };
}
function voltNote(v) {
  if (v == null) return ['не прочитано', 'dim'];
  return v < 11.8 ? ['сильно разряжен, зарядите', 'bad'] : v < 12.2 ? ['подразряжен', 'warn'] : v > 15 ? ['слишком высокое', 'bad'] : ['в норме', 'ok'];
}
function errCard(x) {
  const e = explain(x.code, x.gm, x.haval);
  return `<div class="card"><div class="${x.level > 1 ? 'bad' : 'warn'}"><b>${levelText(x)}</b></div>
  <div class="big">${esc(e.title)}</div>${e.sub ? `<p>Характер: ${esc(e.sub)}.</p>` : ''}
  <p class="dim"><span class="code">${esc(x.code)}</span>, ${esc(x.where)}, ${stateText(x)}</p>
  <details><summary>Что делать</summary><ol>${x.steps.map(s => `<li>${s}</li>`).join('')}</ol>${e.en ? `<p class="dim">${esc(e.en)}</p>` : ''}
  <button class="alt" data-note="${esc(x.code)}">${e.own ? 'Изменить расшифровку' : 'Вписать свою расшифровку'}</button></details></div>`;
}
function plan(r, f, can) {
  const out = [], e = r.engine, bad = k => e && volts(k, e[k])[2] === 'bad';
  if (f.some(x => x.level === 3)) out.push('Не заводите двигатель. Начните с карточки «Опасно».');
  else if (can && !e) out.push('Заведите двигатель: аккумулятор, генератор и показатели проверю сам и допишу в отчёт.');
  if ((r.volt != null && r.volt < 12.2) || bad('rest')) out.push('Зарядите и проверьте аккумулятор: от просадки появляются ложные ошибки.');
  if (bad('min')) out.push('Проверьте аккумулятор под нагрузкой, клеммы и стартер: при пуске напряжение сильно просело.');
  if (bad('run')) out.push('Проверьте генератор, ремень и клеммы: зарядка вне нормы.');
  if (r.fails.length || !r.finished) out.push('Повторите проверку: часть данных не прочитана.');
  else if (r.blocks.some(b => !b.ok) || r.missed.length) out.push(can ? 'Нажмите «Дочитать пропущенное». Что не прочитается, проверьте сканером в сервисе.' : 'Непрочитанное проверьте сканером в сервисе.');
  if (f.length) out.push('Пройдите шаги по каждой ошибке сверху вниз.', 'После ремонта сотрите ошибки, проедьте и проверьте ещё раз.');
  if (!out.length) out.push('Ничего срочного нет. Повторите проверку перед дальней поездкой.');
  if (/Escalade 201[5-7]/.test(r.car)) out.push('Проверьте VIN на nhtsa.gov/recalls: был отзыв 16V651. Из-за ошибки в программе подушки и натяжители ремней могут не сработать, блок перепрошивают.');
  if (can) out.push('В конце выньте адаптер: он разряжает аккумулятор и может вызвать ложные ошибки.');
  return out;
}
// Что изменилось с прошлой проверки этой же машины.
function diff(r) {
  const p = r.vin && !r.cleared && store.get().find(x => x.vin === r.vin && x.date < r.date);
  if (!p) return null;
  const was = new Set(collect(p).map(x => x.code)), now = new Set(collect(r).map(x => x.code));
  return { date: p.date, added: [...now].filter(c => !was.has(c)), gone: isComplete(r) && isComplete(p) ? [...was].filter(c => !now.has(c)) : [] };
}
const files = r => ({ name: reportName(r), html: reportHtml(r), log: r.log || '' });
// После проверки, замера и стирания отчёт сохраняется сам.
function keep(r) {
  if (r.demo) return;
  r.diff = diff(r); store.save(r);
  if (native) { saved = null; native.postMessage({ op: 'save', ...files(r) }); }
}
function showSaved() {
  const e = $('saved'); if (!e || !saved) return;
  e.className = saved.ok ? 'dim' : 'bad'; e.textContent = saved.ok ? 'Отчёт сохранён в iPhone: «Файлы», «На iPhone», «Проверка авто». Чтобы отправить его через интернет, отключитесь от Wi-Fi адаптера.' : 'Файл отчёта не сохранился: ' + saved.text;
}
async function share(r) {
  const x = files(r);
  if (native) return native.postMessage({ op: 'send', ...x });
  const file = new File([reportHtml(r, true)], x.name + '.html', { type: 'text/html' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  $('extra').innerHTML = `<div class="card"><p>Файл «${esc(file.name)}» отправлен в загрузки. Если его там нет, скопируйте текст:</p><textarea readonly>${esc(text(r))}</textarea></div>`; $('extra').scrollIntoView();
}
function result(r, old) {
  const f = collect(r), v = verdict(r), [vt, vc] = voltNote(r.volt), can = !old && !!elm && !elm.dead, d = r.diff;
  demo = !!r.demo;
  const rest = r.blocks.reduce((n, b) => n + b.codes.filter(c => !c.fault).length, 0), retry = can && r.finished && !v.full;
  show(`<h1>${old ? 'Проверка ' + esc(nice(r.date)) : 'Результат'}</h1>${r.car ? `<p class="dim">${esc(r.car)}</p>` : ''}
  <div class="card"><div class="big ${v.cls}">${v.head}</div><p>Найдено ошибок: ${v.n}. Прочитано блоков: ${r.blocks.filter(b => b.ok).length}\u00a0из\u00a0${r.blocks.length}.${rest ? ` Неактивных записей: ${rest}.` : ''}</p>${r.cleared ? '<p class="dim">Показано состояние после стирания.</p>' : ''}
  ${v.full ? '' : `<p class="warn"><b>Прочитано не всё.</b> ${esc(gaps(r)[0])}.</p>`}<p id="saved" class="dim"></p></div>
  ${btn('share', 'Выгрузить отчёт')}
  <h2>Что делать сейчас</h2><div class="card"><ol>${[...plan(r, f, can), ...(can && f.length && !native ? ['До стирания выгрузите отчёт.'] : [])].map(x => `<li>${x}</li>`).join('')}</ol></div>
  <h2>На заведённом двигателе</h2><div class="card" id="eng"></div>
  ${f.length ? '<h2>Ошибки</h2>' + f.map(errCard).join('') : ''}
  ${d && (d.added.length || d.gone.length) ? `<h2>С прошлой проверки</h2><div class="card">${d.added.length ? `<p>Появились: <span class="code">${esc(d.added.join(', '))}</span></p>` : ''}${d.gone.length ? `<p>Исчезли: <span class="code">${esc(d.gone.join(', '))}</span></p>` : ''}</div>` : ''}
  <h2>При включённом зажигании</h2><div class="card"><div class="row"><span>Напряжение у разъёма</span><b class="${vc}">${r.volt == null ? '' : fmt(r.volt) + '\u00a0В, '}${vt}</b></div>
  ${r.ready ? `<div class="row"><span>Лампа Check Engine</span><b class="${r.ready.lamp ? 'bad' : 'ok'}">${r.ready.lamp ? 'включена' : 'выключена'}</b></div>` : ''}
  ${PIDS.filter(p => r.values[p] != null && !['0C', '0D', '04', '11', '1F'].includes(p)).map(p => row(p, r.values[p])).join('')}</div>
  ${r.frame.code ? `<h2>Когда появилась ${esc(r.frame.code)}</h2><div class="card">${PIDS.filter(p => r.frame[p] != null).map(p => row(p, r.frame[p])).join('')}</div>` : ''}
  <h2>Блоки машины</h2>${r.blocks.map((b, i) => `<button class="alt pick" data-b="${i}"><span>${esc(title(b))}</span><span class="${b.ok ? (b.codes.some(c => c.fault) ? 'warn' : 'ok') : 'bad'}">${b.ok ? 'ошибок: ' + b.codes.filter(c => c.fault).length : 'не прочитан'}</span></button>`).join('') || '<div class="card">Блоки не найдены</div>'}
  <div class="card">${r.ready ? `<details><summary>Самопроверка систем</summary>${r.ready.tests.map(t => `<div class="row"><span>${t[0]}</span><b class="${t[1] ? 'ok' : 'warn'}">${t[1] ? 'пройдена' : 'не завершена'}</b></div>`).join('')}</details>` : ''}
  <details><summary>Что не проверено</summary><ul>${[...gaps(r), ...limits(r)].map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
  <details><summary>Технические сведения</summary><p class="dim">VIN: ${esc(r.vin || 'не прочитан')}<br>Адаптер: ${esc(r.adapter)}${r.weak && r.weak.length ? '<br>Не понимает: ' + esc(r.weak.join(', ')) + '. Длинные ответы собраны вручную.' : ''}</p></details></div>
  ${retry ? btn('retry', 'Дочитать пропущенное', 'alt') : ''}${can ? btn('live', 'Живые показатели', 'alt') : ''}
  ${can && clearable(r) ? btn('clear', 'Стереть ошибки', 'del') : ''}${btn('home', old ? 'Назад' : 'Закончить', 'alt')}<div id="extra"></div>
  <p class="dim">Советы общие и не заменяют осмотр в сервисе.</p>`);
  if (!old) showSaved();
  engHtml = ''; drawEngine(r, can);
  on('home', () => home()); on('share', () => share(r)); on('live', () => go(() => liveView(r))); on('clear', () => go(() => confirmClear(r)));
  on('retry', () => go(() => work('Дочитываю пропущенное', r, ui => retryFailed(elm, r, ui), () => result(r))));
  document.querySelectorAll('[data-b]').forEach(x => x.onclick = () => blockView(r, r.blocks[+x.dataset.b], () => result(r, old), can));
  bindNotes(() => result(r, old));
  if (can) watchEngine(r);
}
// --- Замер на заведённом двигателе: ждёт пуска в фоне, пока открыт результат ---
let engHtml = '';
function drawEngine(r, can) {
  const box = $('eng'); if (!box) return;
  const line = ([t, x, c]) => `<div class="row"><span>${t}</span><b class="${c}">${x}</b></div>`, e = r.engine, s = watch && watch.last, again = can ? btn('re2', 'Повторить замер', 'alt') : '';
  const h = e ? ['rest', 'min', 'run'].map(k => line(volts(k, e[k]))).join('') + PIDS.slice(0, 8).filter(p => e.values[p] != null).map(p => row(p, e.values[p], true)).join('')
      + (e.codes.length ? `<p class="warn">После пуска появились ошибки: <span class="code">${esc(e.codes.map(c => c.code).join(', '))}</span></p>` : e.old ? '' : e.ok ? '<p class="ok">Новых ошибок после пуска нет.</p>' : '<p class="warn">Ошибки после пуска прочитаны не полностью.</p>') + again
    : verdict(r).top === 3 ? '<p><b class="bad">Двигатель не заводите.</b> Есть опасная ошибка, поэтому замер пропущен.</p>'
    : r.engineErr ? `<p class="bad">${esc(r.engineErr)}</p>` + again : !can ? '<p class="dim">Замер не сделан.</p>'
    : s && s.text ? `<div class="big warn">${s.text}</div>`
    : s && s.left != null ? `<div class="big ok">Двигатель работает, измеряю</div><p>Осталось ${Math.ceil(s.left / 1000)} с. Не глушите.</p>`
    : `<div class="big warn">Теперь заведите двигатель</div><p>Селектор в P, стояночный тормоз включён, место проветривается. Замер начнётся сам и займёт 20 секунд.</p>${s && s.rest != null ? line(volts('rest', s.rest)) : ''}`;
  if (h === engHtml) return;
  box.innerHTML = engHtml = h; on('re2', () => { r.engine = null; r.engineErr = ''; drawEngine(r, can); watchEngine(r); });
}
function watchEngine(r) {
  if (watch || r.engine || r.engineErr || verdict(r).top === 3) return;
  const w = watch = { stop: false, last: null, ...(demo ? { holdMs: 3000 } : {}) }, s = newBattery();
  w.over = (async () => {
    let err = '';
    for (let n = 0; ; n++) try {
      if (n) { const l = await openLink(true); if (w.stop) { l.close(); break; } link = l; elm = new Elm(l); elm.past = r.log; await checkAdapter(elm); await hello(elm); }
      r.engine = await engineTest(elm, s, r, { engine: x => { if (!w.stop) { w.last = x; drawEngine(r, true); } } }, w); break;
    } catch (e) {
      if (w.stop) break;
      if (n > 8 || (elm && !elm.dead && !elm.hung)) { err = errText(e); break; }
      w.last = { text: 'Связь пропала, подключаюсь снова…' }; drawEngine(r, true); if (link) link.close(); await pause(2000);
    }
    if (watch === w) watch = null;
    if (w.stop) return;
    r.engineErr = err;
    if (demo && link) { link.rpm = 0; link.volt = '12.4V'; }
    if (r.engine) { r.log = journal(elm); keep(r); }
    if ($('eng')) { const y = scrollY; result(r); scrollTo(0, y); }
  })();
}
const clearable = r => r.blocks.some(b => b.ok && b.codes.length) || !!(r.obd && (r.obd.saved.codes.length || r.obd.pending.codes.length));
function bindNotes(redraw) {
  document.querySelectorAll('[data-note]').forEach(x => x.onclick = () => {
    const c = x.dataset.note, v = prompt('Что означает код ' + c + '? Пустая строка удалит запись', notes.get('codes')[c] || '');
    if (v !== null) { const y = scrollY; notes.set('codes', c, v); redraw(); scrollTo(0, y); } });
}
async function work(name, r, f, next) {
  show(`<h1>${name}</h1><div class="card"><div class="bar"><i id="bar"></i></div><p>Не выключайте зажигание.</p></div>`);
  const was = r.clears.length;
  let x; try { x = await f({ progress: p => { if ($('bar')) $('bar').style.width = p * 100 + '%'; } }); }
  catch (e) {
    r.log = journal(elm); const soft = e.soft && !elm.dead;
    if (r.clears.length > was) keep(r); // стирание началось: в отчёте должно остаться, на чём оно прервалось
    show(`<h1>${soft ? 'Пока нельзя' : 'Не завершено'}</h1><div class="card"><p class="bad"><b>${esc(errText(e))}</b></p><p>${soft ? 'В машине ничего не изменилось.' : 'Запустите проверку заново, чтобы увидеть точное состояние.'}</p></div>${soft ? btn('back', 'Назад к результату') : ''}${btn('home', 'В начало', soft ? 'alt' : '')}`);
    on('back', () => result(r)); return on('home', () => home());
  }
  r.log = journal(elm); keep(r); next(x);
}
function blockView(r, b, back, can) {
  const again = () => blockView(r, b, back, can);
  show(`<h1>${esc(title(b))}</h1><div class="card"><div class="row"><span>Адрес</span><b class="code">${esc(b.req)}/${esc(b.res)}</b></div>
  ${b.name ? `<div class="row"><span>Имя в блоке</span><b>${esc(b.name)}</b></div>` : ''}${b.part ? `<div class="row"><span>Номер детали</span><b>${esc(b.part)}</b></div>` : ''}${b.soft ? `<div class="row"><span>Версия программы</span><b>${esc(b.soft)}</b></div>` : ''}</div>
  ${btn('name', 'Назвать блок по-своему', 'alt')}<h2>Все записи: ${b.codes.length}</h2>
  ${!b.ok ? `<div class="card bad"><b>Блок не прочитан:</b> ${esc(b.why)}</div>` : !b.codes.length ? '<div class="card ok"><b>Записей нет</b></div>' : b.codes.map(c => { const e = explain(c.code, c.gm, isHaval(r));
    return `<div class="card"><div class="${c.fault ? 'warn' : 'dim'}"><b>${c.fault ? 'Ошибка' : 'Неактивная запись'}</b></div><div class="big">${esc(e.title)}</div>${e.sub ? `<p>Характер: ${esc(e.sub)}.</p>` : ''}
    <p class="dim"><span class="code">${esc(c.code)}</span>, статус ${hx(c.st)}: ${flags(c)}</p><button class="alt" data-note="${esc(c.code)}">${e.own ? 'Изменить расшифровку' : 'Вписать свою расшифровку'}</button></div>`; }).join('')}
  ${can ? btn('re', 'Перечитать блок', 'alt') : ''}${can && b.ok && b.codes.length ? btn('del', 'Стереть только этот блок', 'del') : ''}${btn('back', 'Назад')}`);
  on('back', back); bindNotes(again);
  on('name', () => { const v = prompt('Название блока. Пустая строка вернёт прежнее', title(b)); if (v !== null) { notes.set('blocks', b.req, v); again(); } });
  on('re', () => go(() => work('Перечитываю блок', r, () => rereadBlock(elm, b), again)));
  on('del', () => go(() => confirmClear(r, b.req)));
}
async function adapterView() {
  drop(); demo = false; let x;
  try { link = await openLink(); elm = new Elm(link); show('<h1>Проверяю адаптер</h1><div class="card">Несколько секунд…</div>'); x = await checkAdapter(elm); } catch (e) { return home(errText(e)); }
  const ok = !x.missing.length, [t, c] = voltNote(x.volt); drop();
  show(`<h1>Адаптер</h1><div class="card"><div class="big ${ok ? 'ok' : 'bad'}">${ok ? 'Нужные команды поддерживает' : 'Не подходит для полной проверки'}</div>
  <p>${ok ? 'Можно проверять машину. ' + (x.weak.length ? 'Часть команд он не понимает, их программа заменяет своими.' : 'Окончательно адаптер покажет себя при чтении блоков.') : 'Прочитает только стандартные ошибки. Для всех блоков нужен адаптер с полной поддержкой ELM327 1.4 или новее.'}</p>
  <div class="row"><span>Версия</span><b>${esc(x.name)}</b></div><div class="row"><span>Напряжение</span><b class="${c}">${x.volt == null ? '' : fmt(x.volt) + '\u00a0В, '}${t}</b></div>${ok && !x.weak.length ? '' : `<p class="dim">Не понимает: ${esc([...x.missing, ...x.weak].join(', '))}</p>`}</div>${btn('home', 'В начало')}`);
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
async function liveView(r) {
  live = true;
  show(`<h1>Живые показатели</h1><div class="card"><p>Можно завести двигатель на улице или в проветриваемом месте. Не смотрите на экран во время движения.</p></div>
  <div class="card" id="lv" aria-live="off">Читаю…</div><p class="dim">Оранжевый цвет: присмотритесь. Красный: выходит за обычные пределы.</p>${btn('back', 'Назад к результату', 'alt')}`);
  on('back', () => { live = false; $('back').disabled = true; });
  let err = '';
  try {
    await functional(elm); elm.quiet = true; const sup = await supported(elm), list = PIDS.filter(p => sup.has(p));
    while (live) {
      const v = {}; for (const p of list) { if (!live) break; const x = await pid(elm, p); if (x !== null) v[p] = x; }
      const box = $('lv'); if (!box || !live) break;
      const hot = v['05'] >= 110 ? '<p class="bad"><b>Перегрев. Остановитесь и заглушите двигатель.</b></p>' : '';
      box.innerHTML = hot + (list.filter(p => p in v).map(p => row(p, v[p], v['0C'] > 0)).join('') || 'Нет данных');
      await new Promise(z => setTimeout(z, 300));
    }
  } catch (e) { err = errText(e); }
  if (elm) elm.quiet = false;
  if (err) home(err); else if (elm) result(r);
}
function confirmClear(r, only) {
  const list = r.blocks.filter(b => b.ok && b.codes.length && (!only || b.req === only)), std = !only && (r.obd.saved.codes.length || r.obd.pending.codes.length);
  const back = () => result(r), kept = !!(native && saved && saved.ok);
  show(`<h1>Стереть ошибки?</h1><h2>Где стереть</h2><div class="card">${list.map(b => `<label class="chk"><input type="checkbox" class="t" value="${esc(b.req)}" ${only ? 'checked' : ''}><span>${esc(title(b))}<br><span class="dim">записей: ${b.codes.length}, из них ошибок: ${b.codes.filter(c => c.fault).length}</span></span></label>`).join('')}
  ${std ? '<label class="chk"><input type="checkbox" class="t" value="OBD"><span>Стандартные коды<br><span class="dim">общая команда для двигателя и коробки</span></span></label>' : ''}</div>${only ? '' : btn('all', 'Выбрать всё', 'alt')}
  <h2>Важно знать</h2><div class="card"><ol><li>Причина не исчезнет: неисправность вернёт код.</li><li>Пропадут данные о моменте ошибки. Сервису они нужны.</li><li>Самопроверка систем начнётся заново.</li><li>Ошибки тормозов, руля и подушек сначала покажите мастеру.</li></ol></div>
  <div class="card"><label class="chk"><input type="checkbox" id="c1" ${kept ? 'checked' : ''}><span>Отчёт сохранён</span></label><label class="chk"><input type="checkbox" id="c2"><span>Машина стоит, двигатель заглушен, зажигание включено</span></label></div>
  ${btn('share', 'Выгрузить отчёт', 'alt')}${btn('yes', 'Стереть выбранное', 'del')}${btn('no', 'Не стирать')}<div id="extra"></div>`);
  const y = $('yes'), a = $('c1'), b = $('c2'), ts = [...document.querySelectorAll('.t')];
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
  on('res', () => result(r)); on('home', () => home()); on('again', () => start(demo, r.gm));
}
home();
