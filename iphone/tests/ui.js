// Проверка экранов в Chrome: NODE_PATH=<папка с puppeteer-core> node iphone/tests/ui.js [папка для снимков]
const pp = require('puppeteer-core'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const PAGE = path.join(__dirname, '../index.html'), OUT = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'obd-ui-')), ONLY = process.argv[3];
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(PAGE)); }).listen(0, '127.0.0.1');
const noBt = "Object.defineProperty(Navigator.prototype,'bluetooth',{get(){return undefined},configurable:true})";
const share = "window.__shared=[];navigator.canShare=()=>true;navigator.share=async x=>{for(const f of x.files)__shared.push([f.name,f.type,await f.text()])};";
// Часы и долгие паузы страницы идут в 8 раз быстрее: замер длится 2,5 с вместо 20.
const fast = 'const real=Date.now.bind(Date),t0=real(),st=setTimeout;Date.now=()=>t0+(real()-t0)*8;window.setTimeout=(f,ms,...a)=>st(f,ms>=400?ms/8:ms,...a);';
const noShare = 'navigator.canShare=undefined;';
// Журнал коротких сообщений: на занятом компьютере опрос экрана их пропускает.
const diary = "window.__was=[];new MutationObserver(()=>{for(const i of ['auto','ask','car','eng']){const e=document.getElementById(i),t=e&&!e.hidden&&e.textContent;if(t&&!__was.includes(t))__was.push(t)}}).observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});";
// Адаптер Bluetooth: пакеты не длиннее 20 байт.
const ble = make => `(()=>{let n=0;const L={};const nt={properties:{notify:true},addEventListener:(e,f)=>L.n=f,startNotifications:async()=>{}};
 const w={properties:{writeWithoutResponse:true},writeValueWithoutResponse:async d=>{if(d.length>20)throw Error('long');__car.write(new TextDecoder().decode(d))}};
 const dev={addEventListener:(e,f)=>L.d=f,gatt:{disconnect(){},connect:async()=>{const car=window.__car=(${make})(++n);car.onData=s=>car===__car&&L.n({target:{value:new TextEncoder().encode(s)}});car.onClose=()=>L.d();
 return{getPrimaryService:async u=>{if(!u.startsWith('0000fff0'))throw Error('no');return{getCharacteristics:async()=>[nt,w]}}}}}};
 Object.defineProperty(Navigator.prototype,'bluetooth',{get(){return{requestDevice:async()=>dev}},configurable:true})})()`;
// Приложение iPhone: make(n) даёт машину для n-го подключения или null, если адаптера нет.
const app = make => `(()=>{let car,n=0;window.__ops=[];window.__files=[];window.webkit={messageHandlers:{obd:{postMessage:m=>{__ops.push(m.op);
 if(m.op==='open'){const c=(${make})(++n);car=window.__car=c;if(!c)return setTimeout(()=>obdEvent('close',''),50);c.onData=d=>car===c&&obdEvent('data',d);c.onClose=()=>car===c&&obdEvent('close','');setTimeout(()=>obdEvent('open',''),10)}
 if(m.op==='close')car=null;if(m.op==='write'&&car)car.write(m.data);
 if(m.op==='save'||m.op==='send'){__files.push(m);setTimeout(()=>obdEvent('saved',m.name+'.pdf'),20)}}}}}})()`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!srv.listening) await new Promise(r => srv.once('listening', r));
  const url = 'http://127.0.0.1:' + srv.address().port, prof = fs.mkdtempSync(path.join(os.tmpdir(), 'obd-prof-'));
  const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: prof }), errs = [];
  const open = async (pre, dark) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); if (dark) await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await p.evaluateOnNewDocument(`{${fast}}` + diary); if (pre) await p.evaluateOnNewDocument(pre); await p.goto(url); return p; };
  const has = (p, t, ms = 25000) => p.waitForFunction(t => document.body.innerText.includes(t), { timeout: ms, polling: 50 }, t).catch(() => { throw Error('нет текста: ' + t); });
  const had = (p, t) => p.waitForFunction(t => __was.some(x => x.includes(t)), { timeout: 25000, polling: 50 }, t).catch(() => { throw Error('не показано: ' + t); });
  const no = async (p, t) => assert(!(await p.evaluate(t => document.body.innerText.includes(t), t)), 'лишний текст: ' + t);
  const shot = (p, n, fullPage = true) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage });
  const fits = async p => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'шире экрана');
  const clk = (p, id) => p.evaluate(i => document.getElementById(i).click(), id), RES = 'Что делать сейчас', DONE = 'Новых ошибок после пуска нет';
  const jobs = {
    async safari() { const p = await open(noBt); await has(p, 'Откройте страницу в Bluefy'); assert(await p.$eval('#go', e => e.disabled)); await fits(p); await shot(p, '1home'); },
    async demo() { const p = await open(noBt + ';' + share); await clk(p, 'demo'); await has(p, 'Идёт проверка'); await shot(p, '2scan', false); await has(p, RES); await had(p, 'Теперь заведите двигатель'); await fits(p); await shot(p, '3result');
      await had(p, 'Двигатель работает, измеряю'); await has(p, DONE); await shot(p, '3engine'); await no(p, '16V651'); await clk(p, 'share'); await p.waitForFunction(() => __shared.length);
      const [name, type, html] = await p.evaluate(() => __shared[0]); assert.match(name, /^ДЕМО Отчёт Haval Great Wall \d{4}-\d\d-\d\d \d\d-\d\d\.html$/); assert.equal(type, 'text/html'); fs.writeFileSync(OUT + '/report.html', html);
      await clk(p, 'live'); await has(p, 'Обороты'); await shot(p, '4live'); await clk(p, 'back'); await has(p, RES);
      await p.evaluate(() => document.querySelector('[data-b="2"]').click()); await has(p, 'Все записи: 2'); await has(p, 'статус'); await shot(p, '8block');
      p.once('dialog', d => d.accept('Мотор')); await clk(p, 'name'); await has(p, 'Мотор');
      await clk(p, 'del'); await has(p, 'Где стереть'); assert(await p.$eval('#yes', e => e.disabled)); await p.click('#c1'); await p.click('#c2'); await clk(p, 'yes'); await has(p, 'Выбранное стёрто'); await clk(p, 'res'); await has(p, 'после стирания');
      await clk(p, 'clear'); await has(p, 'Стереть ошибки?'); await p.click('#c1'); await p.click('#c2'); assert(await p.$eval('#yes', e => e.disabled)); await shot(p, '5clear'); await clk(p, 'all');
      await p.evaluate(() => { link.rpm = 700; }); await clk(p, 'yes'); await has(p, 'Пока нельзя'); await has(p, 'ничего не изменилось'); await p.evaluate(() => { link.rpm = 0; }); await clk(p, 'back'); await has(p, RES);
      await clk(p, 'clear'); await has(p, 'Стереть ошибки?'); await p.click('#c1'); await p.click('#c2'); await clk(p, 'all'); await clk(p, 'yes'); await has(p, 'Стёрто не всё'); await has(p, 'вернулись: B123411'); await shot(p, '6after');
      await clk(p, 'res'); await clk(p, 'share'); await p.waitForFunction(() => __shared.length > 1); const after = await p.evaluate(() => __shared[1][2]); fs.writeFileSync(OUT + '/report-clear.html', after); assert(!after.includes('Когда появилась') && after.includes('выключена') && !after.includes('новых нет')); assert(html.includes('Когда появилась P0301') && html.includes('новых нет')); assert.equal(await p.evaluate(() => store.get().length), 0); },
    async ble() { const p = await open(ble('()=>scenario(new FakeCar())') + ';' + noShare, true); await clk(p, 'go'); await had(p, 'Включите зажигание'); await shot(p, '2wait', false); await had(p, 'Заглушите двигатель'); await has(p, RES); await no(p, 'Демо'); await had(p, 'Двигатель работает, измеряю'); await shot(p, '7dark');
      const t = await p.evaluate(() => text(store.get()[0]) + reportHtml(store.get()[0], true)); assert(!t.includes('LGWTEST') && !t.includes('4C4757')); assert(t.includes('P0301')); await has(p, DONE); assert.equal(await p.evaluate(() => store.get().length), 1); assert(await p.evaluate(() => store.get()[0].engine.run > 13));
      await clk(p, 'share'); await has(p, 'скопируйте текст'); await clk(p, 'home'); await has(p, 'Прошлые проверки'); await p.evaluate(() => document.querySelector('[data-h]').click()); await has(p, 'Назад'); await has(p, 'Зарядка от генератора'); assert(!(await p.$('#clear'))); },
    async clean() { const p = await open(ble("()=>new FakeCar({ecus:{'7E0':{res:'7E8',name:'<img src=x onerror=alert(1)>',codes:''}},saved:''})")); await clk(p, 'go'); await has(p, 'Ошибок в прочитанных блоках нет'); assert(!(await p.$('img'))); assert(!(await p.$('#clear')));
      assert(!(await p.evaluate(() => reportHtml(store.get()[0]).includes('<img')))); },
    async lost() { const p = await open(ble("()=>new FakeCar({dieAt:'750'})")); await clk(p, 'go'); await had(p, 'Связь пропала'); await has(p, 'Прочитано не всё'); await has(p, 'Связь с адаптером потеряна'); assert(!(await p.$('#clear'))); },
    async back() { const p = await open(ble("n=>new FakeCar(n===1?{dieAt:'750'}:{})")); await clk(p, 'go'); await has(p, RES); await has(p, '4\u00a0из\u00a04'); await no(p, 'Прочитано не всё'); },
    async glitch() { const p = await open(ble("()=>new FakeCar({glitch:'733'})")); await clk(p, 'go'); await has(p, RES); await has(p, '4\u00a0из\u00a04'); assert(!(await p.$('#retry')));
      p.once('dialog', d => d.accept('Концевик <b>двери</b>')); await p.evaluate(() => document.querySelector('[data-note=B123411]').click()); await has(p, 'Концевик <b>двери</b>'); },
    async refuse() { const p = await open(ble("()=>new FakeCar({ecus:{'7E0':{res:'7E8',name:'ECM',codes:''},'733':{res:'7B3',name:'ABS',codes:'',refuse:'33'}}})")); await clk(p, 'go'); await has(p, 'нужен доступ дилера'); await clk(p, 'retry'); await has(p, 'Прочитано не всё'); await has(p, '1\u00a0из\u00a02'); },
    async adapter() { const p = await open(ble("()=>new FakeCar({unsupported:'CF'})")); await clk(p, 'adapter'); await has(p, 'Не подходит для полной'); await shot(p, '9adapter'); },
    async adapterWeak() { const p = await open(ble("()=>new FakeCar({unsupported:'FCS'})")); await clk(p, 'adapter'); await has(p, 'Часть команд он не понимает'); await clk(p, 'home'); await clk(p, 'go'); await has(p, '4\u00a0из\u00a04'); await no(p, 'Прочитано не всё'); },
    async danger() { const p = await open(ble("()=>new FakeCar({saved:'0217'})")); await clk(p, 'go'); await has(p, 'Двигатель не заводите'); await no(p, 'Теперь заведите'); assert(await p.evaluate(() => watch === null)); },
    async permanent() { const p = await open(app("()=>new FakeCar({gm:true,saved:'',permanent:'0442',ecus:{'7E0':{res:'7E8',codes:''}}})")); await has(p, RES); await has(p, 'P0442'); await has(p, 'сканером не стирается'); assert(!(await p.$('#clear'))); assert(await p.evaluate(() => __files[0].html.includes('сканером не стирается'))); },
    async clearLost() { const p = await open(app("n=>{const c=new FakeCar();let k=0;c.onCommand=(s,x)=>{if(x==='14FFFFFF'&&++k===2)c.onClose()};return c}")); await has(p, RES); await clk(p, 'clear'); await has(p, 'Стереть ошибки?'); assert(await p.$eval('#c1', e => e.checked)); await p.click('#c2'); await clk(p, 'all'); await clk(p, 'yes'); await has(p, 'Не завершено'); await has(p, 'Запустите проверку заново');
      const h = await p.evaluate(() => __files[__files.length - 1]); assert.match(h.name, /после стирания$/); assert(h.html.includes('не удалось перепроверить') && h.html.includes('итог неизвестен') && h.html.includes('Прочитано не всё')); },
    async escalade() { const p = await open(noBt); await clk(p, 'demo2'); await has(p, 'Cadillac Escalade 2016'); await has(p, '4\u00a0из\u00a04'); await has(p, DONE); await has(p, 'Зарядка от генератора'); await fits(p); await shot(p, '3escalade');
      await has(p, 'левого переднего колеса'); await has(p, 'неправдоподобные показания'); await has(p, '16V651'); await has(p, 'выньте адаптер'); },
    // Один и тот же код у GM и у Haval значит разное: у GM своя таблица, у Haval общий стандарт.
    async gmCodes() { const p = await open(noBt), x = await p.evaluate(() => Object.fromEntries(['C00355A', 'B00120D', 'C056171', 'B137006', 'C007700', 'P1258', 'P1200', 'P0301', 'U2105', 'B3F1104', 'C0035', 'B1000', 'P2101', 'P0128', 'P1516', 'P182E', 'P1761', 'P16F0', 'P1629', 'B0005', 'C1121', 'P124A'].flatMap(c => [true, false].map(g => [(g ? 'gm ' : 'haval ') + c, { ...explain(c, g), ...advise(c, g), word: levelText({ code: c, gm: g, level: advise(c, g).level }) }]))));
      const is = (k, f, re) => assert.match(String([].concat(x[k][f]).join(' ')), re, k + ' ' + f);
      is('gm C00355A', 'title', /^Датчик скорости левого переднего колеса$/); is('gm C00355A', 'sub', /^неправдоподобные показания$/); is('gm C00355A', 'en', /Left Front.*Escalade 2009/); is('gm C00355A', 'steps', /ступичный подшипник.*PIT5569/); assert.equal(x['gm C0035'].sub, null);
      is('haval C0035', 'title', /переднего правого колеса/); assert.doesNotMatch(x['haval C0035'].steps.join(), /PIT/); assert.doesNotMatch(x['haval C0035'].en, /Источник/);
      is('gm B00120D', 'title', /подушка водителя, ступень 1/); is('gm B00120D', 'sub', /сопротивление выше нормы/); is('gm B00120D', 'steps', /розетки 12 В.*PIT5564/); assert.equal(x['gm B00120D'].level, 2); assert.equal(x['haval B00120D'].level, 1);
      is('gm C056171', 'title', /из-за данных другого блока/); is('gm C056171', 'steps', /^Неверные данные прислал другой блок/); is('gm B137006', 'steps', /отключите аккумулятор на 30 секунд/); assert.doesNotMatch(x['haval B137006'].steps.join(), /30 секунд/);
      is('gm C007700', 'title', /^Код GM без расшифровки/); is('gm C007700', 'en', /По общему стандарту: «Низкое давление в шине»/); is('haval C007700', 'title', /^Низкое давление в шине$/); is('gm P1258', 'title', /перегрет/); assert.equal(x['gm P1258'].level, 3); is('gm P1200', 'en', /старый список Cadillac, для этой машины не подтверждён/);
      is('gm P0301', 'title', /^Пропуски зажигания в цилиндре 1$/); is('gm U2105', 'title', /^Нет связи с блоком двигателя$/); is('gm B3F1104', 'title', /Открытой расшифровки нет/); is('gm B3F1104', 'sub', /^обрыв цепи$/); is('gm B3F1104', 'word', /неизвестна/); is('gm B1000', 'word', /^Проверьте$/); is('haval B1000', 'title', /Заводской код производителя/); is('haval B1000', 'word', /неизвестна/);
      for (const [k, n] of Object.entries({ 'gm P2101': 2, 'haval P2101': 2, 'haval P0128': 1, 'gm P1516': 2, 'gm P182E': 2, 'gm P1761': 1, 'gm P16F0': 2, 'gm P1629': 1, 'gm U2105': 2, 'gm C1121': 3, 'gm P124A': 2 })) assert.equal(x[k].level, n, k);
      is('gm P2101', 'steps', /ограничить тягу/); is('gm P182E', 'steps', /коробку/); is('gm P1629', 'steps', /второй ключ/); assert.doesNotMatch(x['gm B0005'].steps.join(), /подушек/); },
    // Полный автомат в приложении: ни одного нажатия до готового отчёта. Адаптер появляется, когда тест уже увидел поиск.
    async native() { const p = await open(app('()=>!window.__near?null:__near++>1?new FakeCar({gm:true}):scenario(new FakeCar({gm:true}))')); await has(p, 'Ищу адаптер'); await shot(p, '1native'); await p.evaluate(() => { window.__near = 1; }); await had(p, 'Включите зажигание'); await had(p, 'Заглушите двигатель'); await has(p, RES); await has(p, 'Отчёт сохранён в iPhone'); await has(p, DONE); await shot(p, '3native');
      const f = await p.evaluate(() => __files.map(x => [x.op, x.name, x.html.length, x.log.length, x.html.includes('Зарядка от генератора'), /1GYS4/.test(x.html + x.log)])); assert.equal(f.length, 2); assert(f.every(x => x[0] === 'save' && x[2] > 5000 && x[3] > 1000 && !x[5])); assert.deepEqual(f.map(x => x[4]), [false, true]); assert.equal(f[0][1], f[1][1]); assert.match(f[0][1], /^Отчёт Cadillac Escalade 2016 \d{4}/);
      await clk(p, 'share'); await p.waitForFunction(() => __files.some(x => x.op === 'send')); const t = await p.evaluate(() => __car.sent.filter(x => /^(04|10|14|2E|11)/.test(x[1])).length); assert.equal(t, 0);
      await clk(p, 'home'); await has(p, 'Подключено.'); await new Promise(r => setTimeout(r, 1500)); await no(p, 'Идёт проверка'); assert.equal(await p.evaluate(() => $('go').hidden), false); await clk(p, 'go'); await has(p, 'Идёт проверка'); },
    // Коды и статусы из отчёта Car Scanner по живому Haval F7x. Адресов блоков в отчёте нет, здесь они условные.
    async havalReport() { const car = { saved: '0133', pending: '0300', ecus: {
        '7E0': { res: '7E8', name: 'ECM', codes: '013300ED' + '03000065' },
        '733': { res: '7B3', name: 'ABS/ESP', codes: 'C155082B' + 'C500052B' },
        '744': { res: '7C4', name: 'TPMS', codes: '408354A9' + '408353A9' + '408352A9' + '408351A9' } } };
      const p = await open(app(`()=>new FakeCar(${JSON.stringify(car)})`)); await has(p, RES); await has(p, 'Отчёт сохранён в iPhone'); await has(p, 'Нужна проверка до дальней поездки'); await fits(p); await shot(p, '9haval');
      const cards = await p.evaluate(() => [...document.querySelectorAll('.card')].map(c => c.textContent)), card = c => cards.find(x => x.includes(c)) || '';
      for (const [c, w] of [['C008351', 'переднее левое'], ['C008352', 'переднее правое'], ['C008353', 'заднее правое'], ['C008354', 'заднее левое']]) {
        assert.match(card(c), new RegExp(`не привязан: ${w} колесо`), c); assert.match(card(c), /манометром/, c); assert.doesNotMatch(card(c), /тормоза и руль|Характер/, c); }
      assert.match(card('U050005'), /Отрицательный ответ блока двигателя/); assert.match(card('U015508'), /сбой сообщений по шине/);
      assert.match(card('P030000'), /катушки всех цилиндров/); assert.match(card('P013300'), /утечки перед датчиком/);
      const html = await p.evaluate(() => __files.find(x => x.op === 'save').html); for (const t of ['переднее левое колесо', 'заднее левое колесо', 'Отрицательный ответ блока двигателя']) assert(html.includes(t), t);
      // Без признака Haval и у GM значения Haval не подставляются.
      const o = await p.evaluate(() => [explain('C008351', false).title, explain('C008351', true, true).title, advise('C008351', true).steps.join()]);
      assert.doesNotMatch(o[0] + o[1], /привязан/); assert.doesNotMatch(o[2], /манометром/); },
    async nativeBack() { const p = await open(app("n=>new FakeCar(n===1?{dieAt:'750'}:{})")); await had(p, 'Haval / Great Wall'); await had(p, 'Связь пропала'); await has(p, '4\u00a0из\u00a04'); await no(p, 'Прочитано не всё'); },
    async nativeStop() { const p = await open(app('()=>new FakeCar({off:99})')); await has(p, 'Включите зажигание'); await clk(p, 'stop'); await has(p, 'Проверка остановлена'); await has(p, 'машина молчит'); await no(p, 'Идёт проверка'); },
    async nativeCrank() { const p = await open(app("n=>{const c=new FakeCar(n===1?{}:{rpm:800,volt:'14.0V'});if(n===1){let k=0,r=0;c.onCommand=(s,x)=>{if(x==='1902FF')r=1;if(r&&x==='ATRV'&&++k===9)c.dieAt=c.sh}}return c}")); await has(p, RES); await had(p, 'Связь пропала'); await has(p, DONE, 40000); await has(p, '14\u00a0В'); } };
  const list = Object.entries(jobs).filter(([k]) => !ONLY || ONLY.split(',').includes(k)), t0 = Date.now();
  const took = [], rs = await Promise.allSettled(list.map(([, f], i) => f().finally(() => { took[i] = ((Date.now() - t0) / 1000).toFixed(0) + ' с'; })));
  let bad = errs.length; rs.forEach((r, i) => { if (r.reason) bad++; console.log(r.reason ? '✖' : '✔', list[i][0], took[i], r.reason ? r.reason.message.split('\n')[0] : ''); });
  if (fs.existsSync(OUT + '/report.html')) for (const n of ['report', 'report-clear']) { const p = await b.newPage(); await p.setContent(fs.readFileSync(`${OUT}/${n}.html`, 'utf8')); await p.pdf({ path: `${OUT}/${n}.pdf`, format: 'A4', margin: { top: 34, right: 34, bottom: 34, left: 34 } }); }
  console.log(`ошибок страницы: ${errs.length} ${errs.join(' | ')}; ${((Date.now() - t0) / 1000).toFixed(1)} с; снимки: ${OUT}`);
  await b.close(); srv.close(); fs.rmSync(prof, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
})();
