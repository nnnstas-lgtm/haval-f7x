// node --test iphone/tests/core.test.js
const { test: one, describe } = require('node:test'), assert = require('node:assert');
const all = [], test = (n, f) => all.push([n, f]); // проверки независимы и в основном ждут, поэтому идут одновременно
const C = require('../src/core.js'), { FakeCar, scenario } = require('../src/car.js');
const ui = { step() {}, done() {}, progress() {} };
async function run(o) {
  const car = new FakeCar(o), elm = new C.Elm(car), rep = C.newReport();
  try { await C.fullScan(elm, rep, ui, { listenMs: 5 }); } catch (e) { rep.fails.push(e.message); }
  return { car, elm, rep };
}
test('полная проверка', async () => {
  const { car, rep } = await run({ busy: ['755'] });
  assert.deepEqual(rep.fails, []);
  assert.ok(C.isComplete(rep));
  assert.deepEqual(rep.blocks.map(b => b.req), ['733', '744', '7E0', '7E1']);
  assert.deepEqual(rep.obd.saved.codes.map(c => c.code), ['P0301', 'P0420']);
  assert.equal(rep.vin, 'LGWTEST0000000001'); assert.equal(rep.volt, 12.4);
  assert.equal(rep.values['05'], 55); assert.equal(rep.values['42'], 12.4);
  assert.equal(rep.frame.code, 'P0301'); assert.equal(rep.frame['0C'], 800);
  assert.equal(rep.blocks[0].name, 'ABS/ESP');
  assert.deepEqual(rep.blocks[0].codes.map(c => c.code), ['U010004', 'U012187']);
  assert.ok(!car.sent.some(([s, c]) => s === '755' && c === '3E00'));
  assert.ok(car.sent.every(([, c]) => c.startsWith('AT') || !['04', '14', '2E', '10', '11', '31'].includes(c.slice(0, 2))));
});
test('групповой адрес с одним ответом не подменяет блок', async () => {
  const { rep } = await run({ saved: '', ecus: { '7E0': { res: '7E8', name: 'ECM', codes: '' } } });
  assert.deepEqual(rep.blocks.map(b => [b.req, b.ok]), [['7E0', true]]); assert.ok(C.isComplete(rep));
});
test('много кодов и потеря кадра', async () => {
  const ecus = { '701': { res: '781', name: 'X', codes: 'D0010409'.repeat(40) } };
  assert.equal((await run({ ecus })).rep.blocks[0].codes.length, 40);
  const { rep } = await run({ ecus, drop: true });
  assert.equal(rep.blocks[0].ok, false); assert.ok(!C.isComplete(rep));
});
test('отказ блока не выдаётся за «ошибок нет»', async () => {
  const { rep } = await run({ ecus: { '701': { res: '781', name: 'X', codes: '', refuse: '33' } } });
  assert.match(rep.blocks[0].why, /дилера/); assert.ok(!C.isComplete(rep));
});
test('двигатель работает, обрыв, слабый адаптер, тишина', async () => {
  let r = await run({ rpm: 800 }); assert.match(r.rep.fails[0], /Двигатель работает/); assert.ok(!r.car.sent.some(x => x[1] === '3E00'));
  r = await run({ dieAt: '750' }); assert.match(r.rep.fails[0], /потеряна/); assert.ok(r.rep.obd.saved.ok); assert.ok(!C.isComplete(r.rep));
  r = await run({ unsupported: 'CF' }); assert.match(r.rep.fails[0], /копию ELM327/); assert.ok(r.rep.obd.saved.ok); assert.ok(!C.isComplete(r.rep));
  await assert.rejects(new C.Elm(new FakeCar({ mute: true })).raw('ATI', 30), /не отвечает/);
});
test('стирание: только блоки с ошибками, затем повторное чтение', async () => {
  const { car, elm, rep } = await run({});
  await assert.rejects(elm.request('04'), /Запрещённая/);
  const r = await C.clearSelected(elm, rep, ui, ['733', '744', '7E0'], true);
  assert.deepEqual(car.sent.filter(x => x[1] === '14FFFFFF').map(x => x[0]), ['733', '744', '7E0']);
  assert.equal(r.obdDone, true); assert.deepEqual(rep.obd.saved.codes, []);
  assert.deepEqual(r.blocks.map(b => b.after), [[], ['B123411'], []]);
  await assert.rejects(elm.request('14FFFFFF'), /Запрещённая/);
});
test('стирание запрещено при работающем двигателе; отказ виден', async () => {
  let r = await run({}); r.car.rpm = 800;
  await assert.rejects(C.clearSelected(r.elm, r.rep, ui, ['7E0'], true), /Двигатель работает/); assert.ok(!r.car.sent.some(x => x[1] === '04'));
  r = await run({}); r.car.ecus['733'].noClear = true;
  const x = (await C.clearSelected(r.elm, r.rep, ui, ['733'], false)).blocks[0];
  assert.equal(x.done, false); assert.equal(x.after.length, 2); assert.match(x.why, /условия/);
});
test('стирание одного блока не трогает остальные', async () => {
  const { car, elm, rep } = await run({}); car.sent.length = 0;
  const r = await C.clearSelected(elm, rep, ui, ['7E0'], false);
  assert.deepEqual(car.sent.filter(x => x[1] === '14FFFFFF'), [['7E0', '14FFFFFF']]); assert.ok(!car.sent.some(x => x[1] === '04'));
  assert.deepEqual(r.blocks[0].after, []); assert.equal(rep.blocks.find(b => b.req === '733').codes.length, 2); assert.equal(rep.obd.saved.codes.length, 2);
});
test('диагностический сеанс: только когда блок требует, с возвратом', async () => {
  const { car, elm, rep } = await run({ ecus: { '701': { res: '781', name: 'X', codes: 'C1000409', needSession: true } } });
  assert.ok(C.isComplete(rep)); assert.equal(rep.blocks[0].codes.length, 1); assert.equal(car.ecus['701'].session, false);
  const r = await C.clearSelected(elm, rep, ui, ['701'], false);
  assert.equal(r.blocks[0].done, true); assert.deepEqual(r.blocks[0].after, []); assert.equal(car.ecus['701'].session, false);
  await assert.rejects(elm.request('1003'), /Запрещённая/);
  assert.ok(!(await run({})).car.sent.some(x => x[1] === '1003'));
});
test('повтор читает только пропущенное', async () => {
  const { car, elm, rep } = await run({ glitch: '733' });
  assert.ok(!C.isComplete(rep)); assert.equal(rep.missed[0].a, '733');
  rep.blocks.find(b => b.req === '744').ok = false; car.sent.length = 0;
  await C.retryFailed(elm, rep, ui);
  assert.ok(C.isComplete(rep)); assert.equal(rep.blocks.length, 4);
  assert.deepEqual([...new Set(car.sent.filter(x => x[1] === '1902FF').map(x => x[0]))].sort(), ['733', '744']);
});
test('проверка адаптера и журнал без VIN', async () => {
  assert.deepEqual((await C.checkAdapter(new C.Elm(new FakeCar()))).missing, []);
  const weak = await C.checkAdapter(new C.Elm(new FakeCar({ unsupported: 'FCS' })));
  assert.deepEqual(weak.missing, []); assert.deepEqual(weak.weak, ['ATFCSH7E0', 'ATFCSD30000A', 'ATFCSM1', 'ATFCSM0']);
  assert.deepEqual((await C.checkAdapter(new C.Elm(new FakeCar({ unsupported: ['CF7', 'CM'] })))).missing, ['ATCF700', 'ATCM700']);
  const { elm } = await run({}), j = C.journal(elm);
  assert.match(j, /0902 > \[VIN скрыт\]/); assert.ok(!j.includes('4C4757')); assert.match(j, /1902FF > /);
});
test('Escalade: протокол GM, адреса, коды и марка по VIN', async () => {
  const { car, rep } = await run({ gm: true });
  assert.deepEqual(rep.fails, []); assert.ok(C.isComplete(rep)); assert.equal(rep.car, 'Cadillac Escalade 2016'); assert.ok(rep.gm);
  assert.deepEqual(rep.blocks.map(b => b.req), ['7E0', '7E2', '241', '243']);
  assert.deepEqual(rep.blocks[0].codes.map(c => [c.code, c.now, c.conf]), [['P030100', true, true], ['P044200', false, true]]);
  assert.deepEqual(rep.blocks[3].codes.map(c => c.code), ['C00355A']);
  assert.ok(!car.sent.some(x => /^(10|19|14|2E)/.test(x[1])));
  assert.equal(car.caf, 1);
});
test('Escalade: оборванный список и молчание не считаются «чисто»', async () => {
  const mk = x => ({ gm: true, ecus: { '7E0': { res: '7E8', codes: '0301001204420010', ...x } } });
  let r = await run(mk({ cut: true })); assert.equal(r.rep.blocks[0].ok, false); assert.match(r.rep.blocks[0].why, /оборвался/);
  r = await run({ ...mk({ silent: true }), vin: '1GYS4TES5GR000001' }); assert.equal(r.rep.blocks[0].ok, false); assert.ok(!C.isComplete(r.rep));
});
test('Escalade: стирание одного блока', async () => {
  const { car, elm, rep } = await run({ gm: true }); car.sent.length = 0;
  const r = await C.clearSelected(elm, rep, ui, ['243', '241'], false);
  assert.deepEqual(car.sent.filter(x => x[1] === '04').map(x => x[0]).sort(), ['241', '243']);
  assert.deepEqual(r.blocks.map(b => [b.req, b.done, b.after]), [['241', true, ['B159002']], ['243', true, []]]);
  assert.equal(rep.blocks[0].codes.length, 2); assert.equal(rep.obd.saved.codes.length, 2);
  await assert.rejects(elm.request('A98212'), /Запрещённая/);
});
test('марка без VIN и чужая марка', async () => {
  assert.equal((await run({ gm: true, vin: ' ', ecus: { '7E0': { res: '7E8', codes: '' } } })).rep.gm, true);
  const r = (await run({ vin: 'WVWZZZ1KZAW000001' })).rep; assert.equal(r.gm, false); assert.equal(r.car, 'Автомобиль WVW'); assert.ok(C.isComplete(r));
  assert.equal((await C.identify(new C.Elm(new FakeCar({ gm: true })))).car, 'Cadillac Escalade 2016');
});
test('аккумулятор: покой, пуск, генератор', () => {
  const s = { rest: null, min: null, run: null, n: 0 };
  for (const [v, r] of [[12.5, 0], [12.5, 0], [9.9, null], [10.4, 180], [13.9, 900], [14.1, 800]]) C.batteryStep(s, v, r);
  assert.equal(s.rest, 12.5); assert.equal(s.min, 9.9); assert.ok(s.run > 13.8);
});
test('запись и сброс заблокированы', async () => {
  const e = new C.Elm(new FakeCar());
  for (const c of ['2EF190', '1101', '1003', '31010203', '2701', '14FFFFFF']) await assert.rejects(e.request(c), /Запрещённая/);
});
test('все 65 536 кодов', () => {
  const s = new Set();
  for (let v = 0; v < 65536; v++) { const c = C.dtcName(v >> 8, v & 255); assert.match(c, /^[PCBU][0-3][0-9A-F]{3}$/); s.add(c); }
  assert.equal(s.size, 65536);
});
test('готовность систем', () => {
  const r = C.readiness([0x82, 0x07, 0x65, 0x04]);
  assert.ok(r.lamp); assert.equal(r.count, 2); assert.equal(r.tests.length, 7); assert.equal(r.tests.filter(t => !t[1]).length, 1);
});

// --- Слабые адаптеры ---
const codes = r => r.blocks.map(b => [b.req, b.name, b.codes.map(c => c.code)]);
test('дешёвый адаптер: длинные ответы собираем вручную, результат тот же', async () => {
  const want = codes((await run({})).rep);
  const many = { '701': { res: '741', name: 'ОЧЕНЬ ДЛИННОЕ ИМЯ'.replace(/[^ ]/g, 'X'), codes: 'D0010409'.repeat(40) } };
  await Promise.all([{ unsupported: 'FCS' }, { unsupported: ['FCS', 'CFC', 'AT0', 'AT1'] }, { lies: 'FCS' }, { lies: ['FCS', 'CFC'] }].map(async o => {
    const { car, rep } = await run(o);
    assert.deepEqual(rep.fails, []); assert.ok(C.isComplete(rep), JSON.stringify(o)); assert.deepEqual(codes(rep), want);
    assert.equal(car.caf, 1); assert.ok(car.sent.every(([, c]) => c.startsWith('AT') || /^(0[123479A]|19|22|3E|30000A|0319|0322)/.test(c)));
    const m = (await run({ ...o, ecus: JSON.parse(JSON.stringify(many)) })).rep; assert.equal(m.blocks[0].codes.length, 40); assert.equal(m.blocks[0].name.length, 17);
  }));
});
test('дешёвый адаптер: потеря кадра и отказ видны и при ручной сборке', async () => {
  const [a, b] = await Promise.all([run({ unsupported: 'FCS', drop: true, ecus: { '701': { res: '741', name: 'X', codes: 'D0010409'.repeat(40) } } }),
    run({ unsupported: 'FCS', ecus: { '701': { res: '741', name: 'X', codes: '', refuse: '33' } } })]);
  assert.equal(a.rep.blocks[0].ok, false); assert.ok(!C.isComplete(a.rep)); assert.match(b.rep.blocks[0].why, /дилера/);
});
test('Escalade: без команды AL или с молчащим фильтром нет ложного «чисто»', async () => {
  const [a, b] = await Promise.all([run({ gm: true, unsupported: 'AL' }), run({ gm: true, lies: 'CF' })]);
  for (const r of [a, b]) { assert.ok(!C.isComplete(r.rep)); assert.ok(r.rep.blocks.every(x => !x.ok)); }
});
// --- Полный автомат ---
const fast = { listenMs: 5, waitMs: 5, holdMs: 60, tickMs: 1 };
const spy = () => { const l = []; return { l, step() {}, done() {}, progress() {}, wait: w => { if (l[l.length - 1] !== w) l.push(w); }, note: t => l.push(t) }; };
const auto = async (cars, u = spy(), ctl = fast) => {
  const elms = [], list = cars.map(o => new FakeCar(o)); let i = 0;
  const rep = await C.autoCheck(async () => { const c = list[Math.min(i++, list.length - 1)]; elms.push(new C.Elm(c)); return elms[elms.length - 1]; }, u, { ...ctl });
  return { rep, u, list, elm: elms[elms.length - 1], opened: i };
};
test('автомат: ждёт зажигание, ждёт остановку двигателя, проверяет и замеряет после пуска', async () => {
  for (const gm of [false, true]) {
    const car = scenario(new FakeCar({ gm })), u = spy(), elm = new C.Elm(car);
    const rep = await C.autoCheck(async () => elm, u, { ...fast });
    assert.deepEqual(u.l, ['ignition', 'engine', '']); assert.deepEqual(rep.fails, []); assert.ok(C.isComplete(rep)); assert.equal(rep.blocks.length, 4);
    car.pending = '01710300'; // код появился уже на заведённом двигателе
    const e = await C.engineTest(elm, C.newBattery(), rep, {}, { ...fast });
    assert.equal(e.rest, 12.4); assert.equal(e.min, 10.1); assert.ok(e.run > 13.5); assert.equal(e.values['0C'], 800); assert.equal(e.values['42'], 14.1); assert.ok(e.ok);
    assert.deepEqual(e.codes.map(c => c.code), ['P0171', 'P0300']);
    const bad = car.sent.filter(([, c]) => !c.startsWith('AT') && /^(04|10|11|14|2E|2F|31|34|3D|AE)/.test(c)); assert.deepEqual(bad, []);
  }
});
test('автомат: после обрыва подключается снова и проверяет до конца', async () => {
  const { rep, u, opened } = await auto([{ dieAt: '750' }, {}]);
  assert.equal(opened, 2); assert.ok(u.l.includes('link')); assert.ok(C.isComplete(rep)); assert.match(rep.log, /потеряна[\s\S]*новое подключение/);
});
test('автомат: связь рвётся каждый раз, остаётся лучший неполный отчёт', async () => {
  const { rep, opened } = await auto([{ dieAt: '750' }]);
  assert.equal(opened, 3); assert.ok(!C.isComplete(rep)); assert.ok(rep.obd.saved.ok); assert.match(rep.fails[0], /потеряна/);
});
test('автомат: сбой на адресе дочитывает сам', async () => {
  const { rep, u } = await auto([{ glitch: '733' }]);
  assert.ok(u.l.includes('Дочитываю пропущенное')); assert.ok(C.isComplete(rep)); assert.equal(rep.blocks.length, 4);
});
test('автомат: остановка и отсутствие адаптера', async () => {
  const ctl = { ...fast }, u = spy(); u.wait = () => { ctl.stop = true; };
  const car = new FakeCar({ off: 99 }), rep = await C.autoCheck(async () => new C.Elm(car), u, ctl);
  assert.match(rep.fails[0], /остановлена/); assert.ok(!rep.obd);
  await assert.rejects(C.autoCheck(async () => { throw new C.ScanError('Адаптер не найден'); }, spy(), fast), /не найден/);
});
test('замер: сброс адаптера при пуске не мешает, без пуска замер заканчивается', async () => {
  const { rep, elm, list: [car] } = await auto([{}]); let n = 0;
  car.onCommand = (sh, c) => { if (c === 'ATRV') { n++; if (n === 3) { car.volt = '8.7V'; car.reset(); car.cf = 0; car.cm = 0x7FF; } if (n === 5) { car.rpm = 750; car.volt = '14.0V'; } } };
  const e = await C.engineTest(elm, C.newBattery(), rep, {}, { ...fast });
  assert.equal(e.min, 8.7); assert.ok(e.run > 13); assert.equal(e.values['0C'], 750);
  const b = await auto([{}]); await assert.rejects(C.engineTest(b.elm, C.newBattery(), b.rep, {}, { ...fast, limitMs: 20 }), /не завели/); assert.equal(b.elm.quiet, false);
});
test('автомат: адаптер, застрявший в прошлой команде, и быстрый опрос зажигания', async () => {
  const car = new FakeCar({ off: 6 }), w = car.write.bind(car); let stuck = true;
  car.write = async s => { if (stuck) { stuck = false; setTimeout(() => car.onData('STOPPED\r\r>?\r\r>'), 1); return; } return w(s); }; // первый байт только прерывает
  const { fails } = await C.autoCheck(async () => new C.Elm(car), spy(), fast); assert.deepEqual(fails, []);
  assert.equal(car.sent.filter(x => x[1] === 'ATSP0').length, 1); // долгий подбор протокола только в первый раз
});
// Адаптер после подключения задумался, затем отвечает на всё по очереди.
const slow = (car, ms) => { const say = car.write.bind(car); let turn = new Promise(r => setTimeout(r, ms)); car.write = async s => { turn = turn.then(() => say(s)); }; return car; };
test('медленный старт адаптера: ответы не сдвигаются, исправный адаптер не назван копией', async () => {
  for (const ms of [700, 3300]) {
    const elm = new C.Elm(slow(new FakeCar(), ms)), a = await C.checkAdapter(elm);
    assert.deepEqual([a.name, a.volt, a.missing, a.weak], ['ELM327 v1.5', 12.4, [], []], `задержка ${ms}`);
    if (ms > 3000) assert.match(C.journal(elm), /опоздавший ответ > \d+ знаков/);
  }
  const rep = await C.autoCheck(async () => new C.Elm(slow(new FakeCar(), 700)), ui, { listenMs: 5, waitMs: 5 });
  assert.deepEqual(rep.fails, []); assert.ok(C.isComplete(rep));
});
test('адаптер не знает команду или отвечает невпопад: разные советы', async () => {
  await assert.rejects(C.checkAdapter(new C.Elm(new FakeCar({ unsupported: 'E0' }))), /не понимает команду ATE0/);
  const car = new FakeCar(), a = car.answer.bind(car); car.answer = c => c === 'ATE0' ? ['ELM327 v1.5'] : a(c);
  await assert.rejects(C.checkAdapter(new C.Elm(car)), /невпопад. Выньте/);
});
test('стирание попадает в отчёт', async () => {
  const { elm, rep } = await run({}); await C.clearSelected(elm, rep, ui, ['7E0', '744'], true);
  assert.deepEqual(rep.clears[0].blocks.map(b => [b.req, b.before.length, b.after]), [['744', 1, ['B123411']], ['7E0', 2, []]]); assert.equal(rep.clears[0].obd.done, true);
});
test('после стирания отчёт показывает новое состояние, а не прежнее', async () => {
  const { elm, rep } = await run({}); assert.ok(rep.ready.lamp); assert.equal(rep.frame.code, 'P0301');
  rep.engine = { codes: [{ code: 'P0171', id: '7E8', conf: false }], values: {}, ok: true };
  await C.clearSelected(elm, rep, ui, ['7E0'], true);
  assert.equal(rep.ready.lamp, false); assert.equal(rep.ready.tests.filter(t => !t[1]).length, 4); assert.equal(rep.values['21'], 0); assert.deepEqual(rep.frame, {}); assert.ok(rep.cleared); assert.deepEqual([rep.engine.codes, rep.engine.old], [[], true]);
  assert.deepEqual(rep.clears[0].obd, { before: ['P0301', 'P0420', 'P0171'], done: true, after: [] }); assert.equal(rep.values['05'], 55);
});
test('стирание: молчание после него не считается «чисто»', async () => {
  const { car, elm, rep } = await run({}), o = car.obd.bind(car); let mute = false;
  car.obd = c => { if (c === '04') mute = true; return mute && c === '03' ? ['NO DATA'] : o(c); };
  const r = await C.clearSelected(elm, rep, ui, [], true);
  assert.equal(r.obdDone, true); assert.equal(rep.clears[0].obd.after, null); assert.ok(!C.isComplete(rep));
});
test('стирание: обрыв связи остаётся в отчёте, прежние коды не выдаются за нынешние', async () => {
  const { car, elm, rep } = await run({}); let n = 0;
  car.onCommand = (sh, c) => { if (c === '14FFFFFF' && ++n === 2) car.dieAt = 'x', car.onClose(); };
  await assert.rejects(C.clearSelected(elm, rep, ui, ['733', '744', '7E0'], true), /потеряна/);
  const [c] = rep.clears; assert.deepEqual(c.blocks.map(b => [b.req, b.done, b.after]), [['733', true, null], ['744', false, null]]);
  assert.match(c.blocks[1].why, /неизвестен/); assert.equal(c.obd.done, false); assert.ok(rep.cleared); assert.ok(!C.isComplete(rep));
  assert.deepEqual(rep.blocks[0].codes, []); assert.match(rep.blocks[0].why, /не перечитан/); assert.equal(elm.allowClear, false);
});
test('дочитывание оборвалось: пропущенное остаётся пропущенным', async () => {
  const { car, elm, rep } = await run({ glitch: '733' }); assert.equal(rep.missed.length, 1);
  car.dieAt = '733'; await assert.rejects(C.retryFailed(elm, rep, ui), /потеряна/); assert.equal(rep.missed.length, 1); assert.ok(!C.isComplete(rep));
});
describe('ядро', { concurrency: true }, () => all.forEach(([n, f]) => one(n, f)));
