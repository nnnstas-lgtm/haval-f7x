// Обмен с ELM327 и разбор ответов. Без интерфейса: проверяется в node.
const READ_ONLY = new Set(['01', '02', '03', '07', '09', '0A', '19', '22', '3E']);
const ELM_ERRORS = ['UNABLE TO CONNECT', 'CAN ERROR', 'BUS ERROR', 'BUFFER FULL', 'BUS BUSY', 'FB ERROR',
  'DATA ERROR', 'RX ERROR', 'STOPPED', 'LV RESET', 'LP ALERT', 'ACT ALERT'];
const NRC = { 0x10: 'общий отказ', 0x11: 'служба не поддерживается', 0x12: 'запрос не поддерживается',
  0x13: 'неверная длина', 0x22: 'условия не выполнены', 0x31: 'запрос вне диапазона', 0x33: 'нужен доступ дилера',
  0x72: 'ошибка записи', 0x78: 'блок не успел ответить', 0x7E: 'недоступно в этом режиме', 0x7F: 'недоступно в этом режиме' };
const GM_READ = '03A9811200000000'; // GMLAN: текущие и сохранённые коды, по одному кадру на код
const GO_ON = '30000A0000000000'; // разрешение продолжать длинный ответ, по кадру в 10 мс: дешёвый адаптер не захлебнётся
const pause = ms => new Promise(r => setTimeout(r, ms));
const hx = (n, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const bytes = s => (s.match(/../g) || []).map(x => parseInt(x, 16));
const ascii = b => String.fromCharCode(...b.filter(x => x > 31 && x < 127)).trim();
class ScanError extends Error {}

class Elm {
  constructor(link) {
    this.link = link; this.buf = ''; this.wait = null; this.log = []; this.dead = null; this.allowClear = this.allowSession = this.hung = this.quiet = false;
    this.fc = true; this.info = null; this.st = 'STFF'; this.past = '';
    link.onData = s => { this.buf += s; if (this.wait && this.buf.includes('>')) this.wait.ok(); };
    link.onClose = () => { this.dead = new ScanError('Связь с адаптером потеряна'); if (this.wait) this.wait.fail(this.dead); };
  }
  _prompt(ms) {
    if (this.dead) return Promise.reject(this.dead);
    if (this.buf.includes('>')) return Promise.resolve();
    return new Promise((res, rej) => {
      const end = f => v => { clearTimeout(t); this.wait = null; f(v); };
      const t = setTimeout(() => { this.hung = true; this.wait.fail(new ScanError('Адаптер не отвечает')); }, ms);
      this.wait = { ok: end(res), fail: end(rej) };
    });
  }
  async raw(cmd, ms = 8000) {
    if (this.dead) throw this.dead;
    this.buf = '';
    const reply = this._prompt(ms);
    reply.catch(() => {});
    try { await this.link.write(cmd + '\r'); await reply; } catch (e) { this.log.push([cmd, [`[${e.message}]`, this.buf.trim()]]); throw e; }
    const lines = this.buf.replace(/[\0>]/g, '').split(/[\r\n]+/).map(x => x.trim()).filter(Boolean);
    if (lines[0] && lines[0].replace(/ /g, '') === cmd) lines.shift();
    if (!this.quiet) this.log.push([cmd, lines]);
    return lines;
  }
  // Опоздавший ответ достался бы следующей команде, и весь обмен пошёл бы со сдвигом. Поэтому ждём тишины.
  async settle(ms = 250) {
    for (let i = 0; i < 20 && !this.dead; i++) {
      this.buf = ''; await pause(ms);
      if (!this.buf) return;
      this.log.push(['опоздавший ответ', [this.buf.length + ' знаков']]);
    }
  }
  async at(cmd, required = true) {
    let l = await this.raw('AT' + cmd);
    for (let i = 0; required && i < 2 && !l.some(x => x.includes('OK')); i++) { await this.settle(); l = await this.raw('AT' + cmd); }
    if (/^ST[0-9A-F]{2}$/.test(cmd)) this.st = cmd;
    if (required && !l.some(x => x.includes('OK')))
      throw new ScanError(l.includes('?') ? `Адаптер не понимает команду AT${cmd}. Скорее всего, это упрощённая копия ELM327: нужен адаптер с полной поддержкой версии 1.4 или новее`
        : 'Адаптер отвечает невпопад. Выньте его из разъёма на 10 секунд и вставьте снова');
    return l;
  }
  allow(p) {
    const clear = p === '04' || p === '14FFFFFF', session = p === '1003' || p === '1001';
    if (!(READ_ONLY.has(p.slice(0, 2)) || p === GM_READ || (clear && this.allowClear) || (session && this.allowSession))) throw new Error('Запрещённая команда ' + p);
  }
  async request(p, ms = 12000) {
    this.allow(p);
    const lines = await this.raw(p, ms);
    return p === GM_READ ? lines : decode(lines);
  }
  // Для адаптера, который сам не принимает длинные ответы: разрешение на продолжение шлём отдельным кадром.
  async manual(res, p, st) {
    this.allow(p);
    const was = this.st; let l = [];
    await this.at('CAF0'); await this.at('CFC0', false); await this.at('ST' + st);
    try {
      l = await this.raw((hx(p.length / 2) + p).padEnd(16, '0'), 30000);
      if (decode(l).errors.some(e => e.startsWith(res))) l = l.concat(await this.raw(GO_ON, 30000));
    } finally { if (!this.dead && !this.hung) { await this.at('CAF1'); await this.at('CFC1', false); await this.at(was); } }
    return decode(l);
  }
  async listen(ms, re = /^7[0-9A-F]{4,18}$/) { // адреса, занятые обычным обменом: их не трогаем
    this.buf = '';
    await this.link.write('ATMA\r');
    await new Promise(r => setTimeout(r, ms));
    if (!this.buf.includes('>')) { const p = this._prompt(5000); p.catch(() => {}); await this.link.write('\r'); await p; }
    const l = this.buf.replace(/[ \0]/g, '').split(/[\r\n>]+/);
    this.log.push(['ATMA', l]);
    return new Set(l.filter(x => re.test(x)).map(x => parseInt(x.slice(0, 3), 16)));
  }
}

function decode(lines) {
  const msgs = {}, open = {}, errors = [];
  const add = (id, m) => (msgs[id] = msgs[id] || []).push(m);
  for (const line of lines) {
    const s = line.replace(/ /g, '').toUpperCase(), hit = ELM_ERRORS.find(e => line.toUpperCase().includes(e));
    if (hit || s === '?') { errors.push(hit || 'адаптер не понял команду'); continue; }
    if (!/^[0-7][0-9A-F]{2}([0-9A-F]{2}){1,8}$/.test(s)) continue;
    const id = s.slice(0, 3), d = bytes(s.slice(3)), kind = d[0] >> 4, low = d[0] & 15;
    if (kind === 0 && low) {
      if (d.length < low + 1) errors.push(id + ': обрезан ответ'); else add(id, d.slice(1, 1 + low));
    } else if (kind === 1 && d.length > 2) {
      if (open[id]) errors.push(id + ': ответ получен не полностью');
      open[id] = { len: low << 8 | d[1], data: d.slice(2), next: 1 };
    } else if (kind === 2) {
      const m = open[id];
      if (!m || m.next !== low) { errors.push(id + ': потеряна часть ответа'); delete open[id]; continue; }
      m.data.push(...d.slice(1)); m.next = (low + 1) & 15;
      if (m.data.length >= m.len) { add(id, m.data.slice(0, m.len)); delete open[id]; }
    }
  }
  for (const id in open) errors.push(id + ': ответ получен не полностью');
  return { msgs, errors };
}

const dtcName = (a, b) => 'PCBU'[a >> 6] + (a >> 4 & 3) + (a & 15).toString(16).toUpperCase() + hx(b);

const F = {
  '04': ['Нагрузка двигателя', '%', d => d[0] * 100 / 255], '05': ['Температура охлаждающей жидкости', '°C', d => d[0] - 40],
  '06': ['Быстрая коррекция топлива', '%', d => d[0] / 1.28 - 100], '07': ['Долгая коррекция топлива', '%', d => d[0] / 1.28 - 100],
  '0B': ['Давление во впуске', 'кПа', d => d[0]], '0C': ['Обороты', 'об/мин', d => (d[0] * 256 + d[1]) / 4],
  '0D': ['Скорость', 'км/ч', d => d[0]], '0F': ['Воздух на впуске', '°C', d => d[0] - 40],
  '10': ['Расход воздуха', 'г/с', d => (d[0] * 256 + d[1]) / 100], '11': ['Дроссель', '%', d => d[0] * 100 / 255],
  '1F': ['Время после пуска', 'с', d => d[0] * 256 + d[1]], '21': ['Пробег с горящим Check Engine', 'км', d => d[0] * 256 + d[1]],
  '2F': ['Топливо в баке', '%', d => d[0] * 100 / 255], '31': ['Пробег после стирания ошибок', 'км', d => d[0] * 256 + d[1]],
  '42': ['Напряжение по данным двигателя', 'В', d => (d[0] * 256 + d[1]) / 1000], '46': ['Температура на улице', '°C', d => d[0] - 40],
  '5C': ['Температура масла', '°C', d => d[0] - 40] };
const LEN2 = new Set(['0C', '10', '1F', '21', '31', '42']);

function findReply(r, head, ids) {
  for (const id of ids || ['7E8', ...Object.keys(r.msgs)])
    for (const m of r.msgs[id] || []) if (head.every((x, i) => m[i] === x)) return m.slice(head.length);
  return null;
}
async function pid(elm, p) {
  const d = findReply(await elm.request('01' + p), [0x41, parseInt(p, 16)]);
  return d && d.length >= (LEN2.has(p) ? 2 : 1) ? F[p][2](d) : null;
}
async function supported(elm) {
  const set = new Set();
  for (const base of [0, 0x20, 0x40]) {
    const d = findReply(await elm.request('01' + hx(base)), [0x41, base]);
    if (!d || d.length < 4) break;
    for (let i = 0; i < 32; i++) if (d[i >> 3] >> (7 - (i & 7)) & 1) set.add(hx(base + i + 1));
    if (!set.has(hx(base + 0x20))) break;
  }
  return set;
}
async function voltage(elm) {
  const m = /(\d+\.\d+)\s*V/i.exec((await elm.at('RV', false)).join(' '));
  return m ? +m[1] : null;
}
const MON = ['Катализатор', 'Подогрев катализатора', 'Система паров топлива', 'Вторичный воздух',
  'Сажевый фильтр / кондиционер', 'Датчики кислорода', 'Подогрев датчиков кислорода', 'EGR / фазы газораспределения'];
function readiness(d) {
  const out = [];
  ['Пропуски зажигания', 'Топливная система', 'Электронные компоненты'].forEach((n, i) => {
    if (d[1] >> i & 1) out.push([n, !(d[1] >> (i + 4) & 1)]); });
  if (!(d[1] & 8)) MON.forEach((n, i) => { if (d[2] >> i & 1) out.push([n, !(d[3] >> i & 1)]); });
  return { lamp: !!(d[0] & 128), count: d[0] & 127, tests: out };
}

async function functional(elm) {
  for (const c of ['CF700', 'CM700', ...(elm.fc ? ['FCSM0'] : []), 'AT1']) await elm.at(c, false);
  await elm.at('SH7DF');
}
async function readObd(elm) {
  const out = {};
  for (const [mode, name] of [['03', 'saved'], ['07', 'pending'], ['0A', 'permanent']]) {
    const r = await elm.request(mode), part = out[name] = { ok: false, codes: [], errors: r.errors };
    for (const id in r.msgs) for (const m of r.msgs[id]) {
      if (m[0] !== parseInt(mode, 16) + 0x40 || m.length < 2) continue;
      if (m.length < 2 + 2 * m[1]) { r.errors.push(id + ': список кодов неполный'); continue; }
      part.ok = true;
      for (let i = 2; i < 2 + 2 * m[1]; i += 2) part.codes.push({ id, code: dtcName(m[i], m[i + 1]) });
    }
    if (r.errors.length) part.ok = false;
  }
  return out;
}
// Лампа и самопроверка, стандартные коды, показатели и условия, при которых появилась ошибка.
async function readEngine(elm, rep) {
  const s = findReply(await elm.request('0101'), [0x41, 1]);
  rep.ready = s && s.length >= 4 ? readiness(s) : null;
  rep.obd = await readObd(elm);
  const sup = await supported(elm);
  rep.values = {}; rep.frame = {};
  for (const p of Object.keys(F)) if (sup.has(p)) { const v = await pid(elm, p); if (v !== null) rep.values[p] = v; }
  if (!rep.obd.saved.codes.length) return;
  const d = findReply(await elm.request('020200'), [0x42, 2, 0]);
  if (!d || d.length < 2 || !(d[0] || d[1])) return;
  rep.frame.code = dtcName(d[0], d[1]);
  for (const p of ['0C', '0D', '05', '04']) {
    const x = findReply(await elm.request('02' + p + '00'), [0x42, parseInt(p, 16), 0]);
    if (x && x.length >= (LEN2.has(p) ? 2 : 1)) rep.frame[p] = F[p][2](x);
  }
}
// Принимать ответы только с одного адреса.
async function only(elm, id) { await elm.at('CF' + id); await elm.at('CM7FF'); }
async function address(elm, b) {
  await elm.at('AT0', false); await elm.at('SH' + b.req); await only(elm, b.res);
  if (elm.fc) for (const c of ['FCSH' + b.req, 'FCSD30000A', 'FCSM1']) await elm.at(c);
}
// Запрос к одному блоку. Если длинный ответ оборвался, собираем его вручную.
async function ask(elm, b, q) {
  const good = r => (r.msgs[b.res] || []).some(m => m[0] !== 0x7F || m[2] !== 0x78) && !r.errors.length;
  let first = null;
  if (elm.fc) { first = await elm.request(q, 30000); if (!first.errors.some(e => e.startsWith(b.res))) return first; }
  for (const st of ['32', '96']) { const r = await elm.manual(b.res, q, st); if (good(r)) return r; first = first || r; }
  return first;
}
// Стандартный диагностический сеанс на время одного действия, затем возврат в обычный.
async function inSession(elm, b, f) {
  elm.allowSession = true;
  try {
    const r = await elm.request('1003');
    if (!(r.msgs[b.res] || []).some(m => m[0] === 0x50)) return;
    try { await f(); } finally { await elm.request('1001'); }
  } finally { elm.allowSession = false; }
}
// Cadillac и другие GM до перехода на UDS. Ответный адрес кодов свой: 7E0 -> 5E8, 243 -> 543.
const gmRes = q => hx(parseInt(q, 16) + (q[0] === '7' ? 8 : 0x400), 3);
const gmList = q => hx(parseInt(q, 16) + (q[0] === '7' ? -0x1F8 : 0x300), 3);
function decodeGm(lines, id) {
  const codes = [], errors = []; let end = false;
  for (const line of lines) {
    const s = line.replace(/ /g, '').toUpperCase(), hit = ELM_ERRORS.find(e => line.toUpperCase().includes(e));
    if (hit || s === '?') { errors.push(hit || 'адаптер не понял команду'); continue; }
    if (!s.startsWith(id) || !/^([0-9A-F]{2}){5,8}$/.test(s.slice(3))) continue;
    const d = bytes(s.slice(3));
    if (d[0] !== 0x81) continue;
    if (!d[1] && !d[2]) { end = true; break; }
    codes.push({ code: dtcName(d[1], d[2]) + hx(d[3]), st: d[4], now: !!(d[4] & 2), conf: !!(d[4] & 16), fault: !!(d[4] & 18), gm: true });
  }
  return { codes, errors, end };
}
async function readGm(elm, b) {
  Object.assign(b, { ok: false, codes: [], why: 'чтение прервалось', gm: true });
  for (let i = 0; i < 2 && !b.ok; i++) {
    await elm.at('SH' + b.req); await only(elm, gmList(b.req)); await elm.at('CAF0');
    let r; try { r = decodeGm(await elm.request(GM_READ, 30000), gmList(b.req)); } finally { if (!elm.dead && !elm.hung) await elm.at('CAF1'); }
    if (r.end && !r.errors.length) { b.ok = true; b.why = ''; b.codes = r.codes; }
    else b.why = r.errors.join('; ') || (r.codes.length ? 'список кодов оборвался' : 'блок не отдал список кодов');
  }
  return b;
}
async function readUds(elm, b) {
  if (b.gm) return readGm(elm, b);
  const nrc = await readCodes(elm, b);
  if (!b.ok && (nrc === 0x7F || nrc === 0x7E)) await inSession(elm, b, () => readCodes(elm, b));
  return b;
}
async function readCodes(elm, b) {
  Object.assign(b, { ok: false, codes: [], why: 'чтение прервалось' });
  let nrc = 0;
  for (const q of ['1902FF', '1902FF', '190209']) {
    const r = await ask(elm, b, q), ms = r.msgs[b.res] || [];
    const good = ms.find(m => m[0] === 0x59 && m[1] === 2);
    if (good && !r.errors.length && good.length >= 3 && (good.length - 3) % 4 === 0) {
      for (let i = 3; i < good.length; i += 4) {
        const st = good[i + 3];
        b.codes.push({ code: dtcName(good[i], good[i + 1]) + hx(good[i + 2]), st, now: !!(st & 1), conf: !!(st & 8), fault: !!(st & 13) });
      }
      b.ok = true; b.why = ''; return 0;
    }
    const n = ms.filter(m => m[0] === 0x7F && m[1] === 0x19).pop();
    b.why = r.errors.join('; ') || (n ? 'блок отказал: ' + (NRC[n[2]] || 'код ' + hx(n[2])) : 'нет полного ответа');
    nrc = n ? n[2] : 0;
    if ([0x11, 0x33, 0x7E, 0x7F].includes(nrc)) break;
  }
  return nrc;
}
async function ident(elm, b) {
  if (b.gm) return;
  await elm.at('ST32');
  for (const [did, key] of [['F197', 'name'], ['F187', 'part'], ['F195', 'soft']]) {
    const m = findReply(await ask(elm, b, '22' + did), [0x62, ...bytes(did)], [b.res]);
    if (m) b[key] = ascii(m).slice(0, 40);
  }
  await elm.at('STFF');
}
async function probe(elm, req, rep) {
  await elm.at('SH' + req);
  if (rep.gm) await only(elm, gmRes(req));
  const r = await elm.request(rep.gm ? '3E' : '3E00');
  if (r.errors.length) rep.missed.push({ a: req, why: r.errors.join('; ') });
  return Object.keys(r.msgs).filter(i => i !== req && r.msgs[i].some(m => m[0] === 0x7E || (m[0] === 0x7F && m[1] === 0x3E)));
}
const stopIf = c => { if (c && c.stop) throw new ScanError('Проверка остановлена'); };

// Марка видна по VIN; если он не прочитан, двигатель GM узнаём по ответу на его собственную команду.
async function isGm(elm, vin) {
  if (/^(LGW|XZG)/.test(vin)) return false;
  if (!/^([1-3]G|XWF)/.test(vin) && vin.length === 17) return false;
  const b = { req: '7E0', res: '7E8' };
  await elm.at('STFF'); await readGm(elm, b); await elm.at('ST32'); await functional(elm);
  return b.ok || /^[1-3]G/.test(vin);
}
function carName(vin, gm) {
  if (/^(LGW|XZG)/.test(vin)) return 'Haval / Great Wall';
  if (!gm) return vin ? 'Автомобиль ' + vin.slice(0, 3) : 'Автомобиль';
  const y = 'ABCDEFGHJKLMNPRSTVWXY123456789'.indexOf(vin[9]);
  return (/^1GY[ST]/.test(vin) ? 'Cadillac Escalade' : /^(1G6|[13]GY)/.test(vin) ? 'Cadillac' : 'GM') + (y >= 0 && /[A-Z]/.test(vin[6] || '') ? ' ' + (2010 + y) : '');
}
// Обе машины работают по CAN 11 бит 500 кбит/с, поэтому сначала он, затем автоматический подбор.
async function hello(elm, quick) {
  for (const p of quick ? ['SP6'] : ['SP6', 'SP0']) { await elm.at(p); if (Object.keys((await elm.request('0100', 40000)).msgs).length) return true; }
  return false;
}
// Быстрое знакомство при подключении: адаптер, напряжение, VIN.
async function identify(elm, quick) {
  const a = quick ? elm.info : await checkAdapter(elm), out = { ...a, car: '', vin: '' };
  if (!(await hello(elm, quick))) return out;
  const v = findReply(await elm.request('0902'), [0x49, 2]);
  out.vin = v ? ascii(v).slice(-17) : ''; out.car = carName(out.vin, /^[1-3]G/.test(out.vin));
  return out;
}
async function fullScan(elm, rep, ui, ctl = {}, range = null) {
  const step = async (n, f) => { stopIf(ctl); ui.step(n); await f(); ui.done(n); };
  await step('adapter', async () => {
    const a = await checkAdapter(elm);
    rep.adapter = a.name; rep.volt = a.volt; rep.lacks = a.missing; rep.weak = a.weak;
  });
  await step('car', async () => {
    if (!(await hello(elm))) throw new ScanError('Машина не отвечает. Включите зажигание, проверьте, что адаптер вставлен до упора');
    rep.proto = (await elm.at('DPN', false)).join('').replace(/^A/, '');
    const v = findReply(await elm.request('0902'), [0x49, 2]);
    rep.vin = v ? ascii(v).slice(-17) : '';
    rep.gm = rep.proto === '6' && !rep.lacks.length ? await isGm(elm, rep.vin) : /^[1-3]G/.test(rep.vin);
    rep.car = carName(rep.vin, rep.gm);
    ui.car && ui.car(rep.car);
  });
  await step('obd', () => readEngine(elm, rep));
  if (rep.proto !== '6') throw new ScanError('Стандартные коды прочитаны, но связь идёт по другому протоколу (' + rep.proto + '), поэтому остальные блоки не опрошены');
  if (rep.values['0C'] > 0) throw new ScanError('Двигатель работает. Заглушите его, включите зажигание без пуска и повторите проверку');
  if (rep.lacks.length) throw new ScanError('Адаптер не понимает ' + rep.lacks.join(', ') + '. Похоже на упрощённую копию ELM327: стандартные ошибки прочитаны, остальные блоки с ним не проверить');
  await step('find', async () => {
    const list = [], add = (a, z) => { for (; a <= z; a++) list.push(a); };
    if (rep.gm) { add(0x7E0, 0x7E7); add(0x241, 0x25F); } else add(...(range || [0x700, 0x7FF]));
    for (const c of rep.gm ? ['CF240', 'CM7E0'] : ['CF700', 'CM700']) await elm.at(c);
    const busy = await elm.listen(ctl.listenMs ?? 2000, rep.gm ? /^2[45][0-9A-F]{3,17}$/ : undefined);
    rep.busy = [...busy].map(x => hx(x, 3));
    await elm.at('AT0', false); await elm.at('ST19');
    const taken = new Set(), group = new Set(), claims = {};
    for (const [n, a] of list.entries()) {
      stopIf(ctl); ui.progress((n + 1) / list.length, rep.blocks.length);
      if (a === 0x7DF || busy.has(a) || taken.has(hx(a, 3))) continue;
      const req = hx(a, 3);
      const ids = await probe(elm, req, rep);
      if (ids.length === 1) {
        // Один ответ может прийти и на групповой адрес, поэтому помним все варианты.
        const res = ids[0]; taken.add(res);
        if (claims[res]) claims[res].alts.push(req);
        else rep.blocks.push(claims[res] = { req, res, gm: !!rep.gm, alts: [req], ok: false, codes: [], why: 'не дошла очередь' });
      }
      else ids.forEach(i => group.add(i));
    }
    rep.lost = [...group].filter(i => !taken.has(i)); // ответили только на общий запрос
  });
  await step('read', async () => {
    await elm.at('STFF');
    for (const [i, b] of rep.blocks.entries()) {
      stopIf(ctl); ui.progress(i / rep.blocks.length, rep.blocks.length);
      const own = hx(parseInt(b.res, 16) - 8, 3), alts = b.alts;
      delete b.alts;
      if (alts.includes(own)) alts.unshift(...alts.splice(alts.indexOf(own), 1));
      for (const q of alts) { b.req = q; await address(elm, b); await readUds(elm, b); if (b.ok) break; }
      if (!b.ok && b.req !== alts[0]) { b.req = alts[0]; await address(elm, b); await readUds(elm, b); }
      await ident(elm, b);
    }
  });
  rep.finished = true;
}
const obdOk = o => !!o && o.saved.ok && o.pending.ok;
const isComplete = r => !!(r.finished && r.blocks.length && r.blocks.every(b => b.ok) && !r.fails.length && !r.missed.length && !r.lost.length && obdOk(r.obd));

async function engineOff(elm) {
  await functional(elm);
  const rpm = await pid(elm, '0C');
  // soft: до самого действия дело не дошло, в машине ничего не изменилось
  if (rpm === null) throw Object.assign(new ScanError('Не удалось убедиться, что двигатель заглушен. Включите зажигание и повторите'), { soft: true });
  if (rpm > 0) throw Object.assign(new ScanError('Двигатель работает. Заглушите его, включите зажигание без пуска и повторите'), { soft: true });
}
// Стирает только в выбранных блоках, затем читает заново всё, что стирание меняет.
// Запись о стирании попадает в отчёт сразу: если связь оборвётся, будет видно, на чём остановились.
async function clearSelected(elm, rep, ui, reqs, needObd) {
  await engineOff(elm);
  const std = () => [...new Set([...rep.obd.saved.codes, ...rep.obd.pending.codes, ...(rep.engine ? rep.engine.codes : [])].map(c => c.code))];
  const res = { blocks: [], obdAsked: needObd, obdDone: null }, targets = rep.blocks.filter(b => reqs.includes(b.req));
  const rec = { at: new Date().toISOString(), blocks: res.blocks, obd: needObd ? { before: std(), done: false, after: null } : null };
  await elm.at('STFF');
  rep.clears.push(rec);
  elm.allowClear = true;
  try {
    for (const [i, b] of targets.entries()) {
      ui.progress(i / (targets.length + 1), targets.length);
      await address(elm, b);
      const x = { req: b.req, before: b.codes.map(c => c.code), done: false, why: 'связь оборвалась, итог неизвестен', after: null };
      res.blocks.push(x);
      const go = async () => {
        const r = await elm.request(b.gm ? '04' : '14FFFFFF', 30000), ms = r.msgs[b.res] || [], n = ms.filter(m => m[0] === 0x7F && m[1] === (b.gm ? 4 : 0x14)).pop();
        x.done = ms.some(m => m[0] === (b.gm ? 0x44 : 0x54));
        x.why = x.done ? '' : n ? NRC[n[2]] || 'код ' + hx(n[2]) : r.errors.join('; ') || 'нет ответа';
        return n && n[2];
      };
      const nrc = await go();
      if (!x.done && !b.gm && [0x22, 0x7E, 0x7F].includes(nrc)) await inSession(elm, b, go);
      if (x.done) { rep.cleared = true; Object.assign(b, { ok: false, codes: [], why: 'после стирания не перечитан' }); }
    }
    if (needObd) {
      await functional(elm);
      rec.obd.done = res.obdDone = !!findReply(await elm.request('04', 30000), [0x44]);
      if (res.obdDone) { rep.cleared = true; for (const k in rep.obd) rep.obd[k] = { ok: false, codes: [], errors: [] }; }
    }
  } finally { elm.allowClear = false; }
  for (const x of res.blocks) {
    const b = rep.blocks.find(y => y.req === x.req);
    await address(elm, b); await readUds(elm, b);
    x.after = b.ok ? b.codes.filter(c => c.fault).map(c => c.code) : null;
  }
  await functional(elm);
  await readEngine(elm, rep);
  if (!obdOk(rep.obd)) { await pause(1500); await readEngine(elm, rep); } // сразу после стирания двигатель может промолчать
  if (rep.engine) Object.assign(rep.engine, { codes: [], old: true }); // что осталось, уже есть в стандартных кодах
  if (needObd) rec.obd.after = obdOk(rep.obd) ? std() : null;
  ui.progress(1, targets.length);
  return res;
}
// Повторяет только то, что не прочиталось.
async function retryFailed(elm, rep, ui) {
  await engineOff(elm);
  const again = rep.missed; rep.missed = [];
  await elm.at('AT0', false); await elm.at('ST32');
  try { for (const m of again) { const ids = await probe(elm, m.a, rep); if (ids.length === 1 && !rep.blocks.some(b => b.res === ids[0])) rep.blocks.push({ req: m.a, res: ids[0], gm: !!rep.gm, ok: false, codes: [], why: 'не дошла очередь' }); } }
  catch (e) { rep.missed = again; throw e; } // оборвалось: пропущенное остаётся пропущенным
  rep.lost = rep.lost.filter(i => !rep.blocks.some(b => b.res === i));
  await elm.at('STFF');
  const bad = rep.blocks.filter(b => !b.ok);
  for (const [i, b] of bad.entries()) { ui.progress(i / bad.length, rep.blocks.length); await address(elm, b); await readUds(elm, b); if (!b.name) await ident(elm, b); }
  await functional(elm);
  if (!obdOk(rep.obd)) rep.obd = await readObd(elm);
}
async function rereadBlock(elm, b) { await engineOff(elm); await elm.at('STFF'); await address(elm, b); await readUds(elm, b); await ident(elm, b); }
// Команды, без которых нельзя опросить все блоки. Отказ виден сразу, ложное «OK» копии — нет.
async function checkAdapter(elm) {
  if (!elm.info) { // адаптер мог остаться занятым прошлой командой: прерываем её и ждём, пока он договорит
    elm.buf = ''; await elm.link.write('ATI\r');
    await elm._prompt(3000).catch(() => { elm.hung = false; });
    await elm.settle();
  }
  await elm.raw('ATZ', 10000);
  for (const c of ['E0', 'L0', 'S0', 'H1', 'CAF1']) await elm.at(c);
  const test = async (...l) => { const no = []; for (const c of l) if (!(await elm.at(c, false)).some(x => x.includes('OK'))) no.push('AT' + c); return no; };
  const missing = await test('SP6', 'SH7E0', 'CAF0', 'CAF1', 'CF700', 'CM700', 'ST32', 'SH7DF'); // замены этим командам нет
  const al = await test('AL'), fc = await test('FCSH7E0', 'FCSD30000A', 'FCSM1', 'FCSM0');
  elm.fc = !fc.length; // без этих команд длинные ответы собирает manual
  await functional(elm);
  return elm.info = { name: (await elm.at('I', false)).join(' '), volt: await voltage(elm), missing, weak: [...al, ...fc] };
}
// Журнал обмена для разбора сбоев. Ответ с VIN скрыт.
const journal = elm => (elm.past ? elm.past + '\n--- новое подключение ---\n' : '') + elm.log.map(([c, l]) => c + ' > ' + (c === '0902' ? '[VIN скрыт]' : l.join(' | '))).join('\n');
// Копит замеры: покой, просадка при пуске, работа генератора.
function batteryStep(s, v, rpm) {
  if (v === null) return s;
  if (rpm > 400) { s.run = s.run === null ? v : s.run * 0.8 + v * 0.2; s.n++; }
  else if (s.run === null) { if (rpm === 0 && s.min === null) s.rest = Math.max(s.rest ?? 0, v); if (s.rest !== null && v < s.rest - 0.7) s.min = Math.min(s.min ?? v, v); }
  return s;
}
const newReport = () => ({ date: new Date().toISOString(), finished: false, blocks: [], fails: [], missed: [], lost: [], values: {}, frame: {}, clears: [] });
const newBattery = () => ({ rest: null, min: null, run: null, n: 0, t0: 0 });

// Ждёт включённого зажигания и заглушённого двигателя.
async function waitReady(elm, ui, ctl) {
  for (let n = 0; ; n++) {
    stopIf(ctl);
    const x = await identify(elm, n % 6 > 0), why = !x.car ? 'ignition' : (await pid(elm, '0C')) > 0 ? 'engine' : '';
    if (ui.wait) ui.wait(why, x);
    if (!why) return x;
    await pause(ctl.waitMs ?? 2000);
  }
}
// Вся проверка без участия человека. connect(n) открывает связь, n > 0 означает повтор после обрыва.
async function autoCheck(connect, ui, ctl = {}) {
  const score = r => (r.finished ? 1000 : 0) + (r.obd ? 1 : 0) + r.blocks.filter(b => b.ok).length;
  for (let n = 0, best = null; ; n++) {
    const rep = newReport(); let elm = null;
    try {
      elm = await connect(n); elm.past = best ? best.log : '';
      await waitReady(elm, ui, ctl);
      await fullScan(elm, rep, ui, ctl);
      if (!isComplete(rep) && rep.blocks.length) { if (ui.note) ui.note('Дочитываю пропущенное'); await retryFailed(elm, rep, ui); }
    } catch (e) {
      if (!elm && !best) throw e;
      rep.fails.push(e instanceof ScanError ? e.message : 'Сбой: ' + (e && e.message || e));
    }
    const log = elm ? journal(elm) : best.log;
    if (!best || score(rep) >= score(best)) best = rep;
    best.log = log;
    if (ctl.stop || (elm && !elm.dead && !elm.hung) || n >= 2) return best;
    if (ui.wait) ui.wait('link');
    await pause(ctl.waitMs ?? 2000);
  }
}
// Замер на заведённом двигателе. Пуск замечает сам, накопленное хранит в s, чтобы пережить обрыв связи при пуске.
async function engineTest(elm, s, rep, ui, ctl = {}) {
  const hold = ctl.holdMs ?? 20000, end = Date.now() + (ctl.limitMs ?? 900000);
  await functional(elm);
  elm.quiet = true;
  try {
    for (let lost = 0; ;) {
      stopIf(ctl);
      if (!s.t0 && Date.now() > end) throw new ScanError('Двигатель не завели, замер не сделан');
      const v = await voltage(elm), rpm = await pid(elm, '0C');
      batteryStep(s, v, rpm);
      if (rpm === null) { if (++lost > 4) { lost = 0; await checkAdapter(elm); await hello(elm); await functional(elm); } } // просадка могла сбросить адаптер
      else { lost = 0; if (rpm > 400) s.t0 = s.t0 || Date.now(); else if (!rpm) s.t0 = 0; }
      const left = s.t0 ? Math.max(0, hold - (Date.now() - s.t0)) : null;
      if (ui.engine) ui.engine({ ...s, left });
      if (left === 0) break;
      await pause(ctl.tickMs ?? 100);
    }
  } finally { elm.quiet = false; }
  const out = { at: new Date().toISOString(), rest: s.rest ?? rep.volt, min: s.min, run: s.run, values: {}, codes: [], ok: false }, sup = await supported(elm);
  for (const p of Object.keys(F)) if (sup.has(p)) { const v = await pid(elm, p); if (v !== null) out.values[p] = v; }
  const o = await readObd(elm), was = new Set([...rep.obd.saved.codes, ...rep.obd.pending.codes].map(c => c.code));
  out.ok = obdOk(o);
  for (const [k, conf] of [['saved', true], ['pending', false]]) for (const c of o[k].codes)
    if (!was.has(c.code) && !out.codes.some(x => x.code === c.code)) out.codes.push({ code: c.code, id: c.id, conf });
  return out;
}

if (typeof module !== 'undefined') module.exports = { Elm, ScanError, decode, dtcName, fullScan, clearSelected, retryFailed, rereadBlock, checkAdapter, journal, identify, carName, decodeGm, batteryStep, newBattery, newReport, waitReady, autoCheck, engineTest, hello, isComplete, readiness, supported, pid, voltage, functional, F, hx, bytes };
