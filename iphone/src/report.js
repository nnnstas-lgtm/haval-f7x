// Отчёт одним файлом: для сервиса, печати и перепроверки. Приложение для iPhone делает из него PDF.
const VERSION = '1.3';
const BITS = [[1, 'есть сейчас'], [4, 'ожидает подтверждения'], [8, 'подтверждена'], [32, 'появлялась после прошлого стирания'], [128, 'просит включить лампу']];
const flags = c => (c.gm ? [[2, 'есть сейчас'], [16, 'сохранена'], [128, 'просит включить лампу']] : BITS).filter(x => c.st & x[0] && !(x[0] === 4 && c.st & 8 && !c.gm)).map(x => x[1]).join(', ') || 'проверка ещё не пройдена';
const stateText = x => x.perm ? 'постоянная: сканером не стирается, машина уберёт её сама, когда в поездках убедится в исправности' : x.where === AFTER ? 'появилась после пуска' : x.now ? 'есть сейчас' : x.conf ? 'сохранена, сейчас не подтверждена' : 'ещё не подтверждена';
const levelText = x => x.level === 1 && !lookup(x.code.slice(0, 5), x.gm) ? 'Важность неизвестна' : ['', 'Проверьте', 'Важно', 'Опасно'][x.level];
const AFTER = 'Двигатель, после пуска';
const longDate = d => new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const PIDS = ['0C', '05', '5C', '42', '06', '07', '0B', '10', '04', '11', '0F', '46', '2F', '0D', '1F', '21', '31']; // порядок показа
const stamp = d => { const x = new Date(d), p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())} ${p(x.getHours())}-${p(x.getMinutes())}`; };
const reportName = r => `${r.demo ? 'ДЕМО ' : ''}Отчёт ${(r.car || 'Автомобиль').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/ +/g, ' ').trim()} ${stamp(r.date)}${r.cleared ? ' после стирания' : ''}`;

// Что не прочитано. Пустой список означает полную проверку.
function gaps(r) {
  const out = [...r.fails];
  if (!r.finished && !out.length) out.push('Проверка не закончена');
  if (r.missed.length) out.push('Сбой связи на адресах: ' + r.missed.map(m => m.a).join(', '));
  if (r.lost.length) out.push('Блоки ответили только на общий запрос: ' + r.lost.join(', '));
  for (const [k, t] of [['saved', 'сохранённые'], ['pending', 'ожидающие']]) if (r.obd && !r.obd[k].ok) out.push(`Стандартные коды (${t}) прочитаны не полностью`);
  for (const b of r.blocks) if (!b.ok) out.push(`${title(b)} (${b.req}): ${b.why}`);
  if (r.finished && !r.blocks.length) out.push('Блоки не найдены');
  return out;
}
const limits = r => [...(r.busy && r.busy.length ? ['Адреса, занятые обычным обменом машины, не опрашивались: ' + r.busy.join(', ')] : []), ...(r.engine ? [] : ['Замер на заведённом двигателе не сделан']),
  ...(r.gm ? ['Часть кузовной электроники Escalade подключена к отдельной однопроводной шине, обычный ELM327 её не читает', 'Смысл кодов B и C взят из заводских описаний GM для Escalade 2009. У Escalade 2016 отдельные коды могут отличаться'] : []), 'Молчащие и закрытые блоки программа не видит'];

// Аккумулятор и генератор: граница «плохо», граница «проверьте», верхний предел.
const VOLTS = { rest: ['Аккумулятор в покое', 11.8, 12.2], min: ['Просадка при пуске', 9, 9.6], run: ['Зарядка от генератора', 12.6, 13.2, 15.2] };
function volts(k, v) {
  const [t, bad, warn, max] = VOLTS[k];
  if (v == null) return [t, 'не измерено', 'dim'];
  const c = v < bad || v > (max || 99) ? 'bad' : v < warn ? 'warn' : 'ok';
  return [t, `${fmt(v)}\u00a0В, ${{ bad: 'плохо', warn: 'проверьте', ok: 'норма' }[c]}`, c];
}

// Строки таблиц сделаны сеткой: движок iPhone рвёт обычные строки между страницами. Шрифт не системный: из-за него в PDF буква «к» копируется как «ĸ».
const REPORT_CSS = `body{font:13px/1.4 'Helvetica Neue',Arial,sans-serif;color:#111;background:#fff;max-width:760px;margin:0 auto;padding:12px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:20px 0 6px;break-inside:avoid}h2::after{content:'';display:block;height:110px;margin-bottom:-110px}p{margin:0 0 6px}ol,ul{margin:0;padding-left:20px}li{margin-bottom:3px}
table,thead,tbody{display:block}tr{display:grid;grid-template-columns:var(--c);column-gap:10px;align-items:baseline;border-bottom:1px solid #ccc;break-inside:avoid}td,th{display:block;min-width:0;padding:5px 0;text-align:left;overflow-wrap:break-word}th{font-size:11px;color:#555}
.ok{color:#157f3c}.warn{color:#a35a00}.bad{color:#c2261c}.dim{color:#555;font-size:11px}.box{border:1px solid #bbb;border-radius:8px;padding:10px 12px;margin:10px 0;break-inside:avoid}.big{font-size:18px;font-weight:700}
code{font:700 12px Menlo,monospace;white-space:nowrap}pre{font:10px/1.35 Menlo,monospace;white-space:pre-wrap;overflow-wrap:anywhere}`;
const COLS = { pair: '3fr 2fr', values: '2fr 1fr 1fr', errors: '88px 1.25fr 1fr', blocks: '1.3fr 74px 1.4fr 1.3fr', records: '1fr 66px 2.4fr 1.4fr 40px', clears: '1fr 1.4fr 1.2fr' };
function reportHtml(r, withLog) {
  const f = collect(r), v = verdict(r), e = r.engine, g = gaps(r), d = r.diff;
  const table = (kind, head, rows) => rows.length ? `<table style="--c:${COLS[kind].replace(/([\d.]+fr)/g, 'minmax(0,$1)')}">${head.length ? `<thead><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map(x => `<tr>${x.map(y => `<td>${y}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  const sec = (h, b) => b ? `<h2>${h}</h2>${b}` : '', list = a => a.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const code = c => `<code>${esc(c)}</code>`, b = (c, t) => `<b class="${c}">${t}</b>`, val = (o, p, run) => o && o[p] != null ? b(judge(p, o[p], run), `${fmt(o[p])}\u00a0${F[p][1]}`) : '';
  const name = c => { const x = explain(c.code, c.gm, isHaval(r)); return `<b>${esc(x.title)}</b>${x.sub ? '. Характер: ' + esc(x.sub) : ''}${x.en ? `<br><span class="dim">${esc(x.en)}</span>` : ''}`; };
  const records = r.blocks.flatMap(x => x.codes.map(c => [esc(title(x)), code(c.code), name(c), esc(flags(c)), code(hx(c.st))]));
  const std = r.obd ? [['saved', 'сохранённые'], ['pending', 'ожидающие'], ['permanent', 'постоянные']].map(([k, t]) => [t, r.obd[k].codes.length ? r.obd[k].codes.map(c => code(c.code)).join(', ') : r.obd[k].ok ? 'нет' : k === 'permanent' ? 'машина не отдаёт' : b('bad', 'не прочитаны')]) : [];
  const body = `<h1>Отчёт о проверке автомобиля</h1><p>${esc(r.car || 'Автомобиль')}, VIN ${r.vin ? 'заканчивается на ' + esc(r.vin.slice(-4)) : 'не прочитан'}<br>${esc(longDate(r.date))}${r.demo ? '<br><b>ДЕМО: это не ваша машина</b>' : ''}</p>
  <div class="box"><p class="big ${v.cls}">${v.head}</p><p>Ошибок: ${v.n}. Прочитано блоков: ${r.blocks.filter(x => x.ok).length}\u00a0из\u00a0${r.blocks.length}. ${v.full ? 'Проверка полная.' : b('warn', 'Прочитано не всё, список ниже.')}</p>${r.cleared ? '<p>Показано состояние после стирания.</p>' : ''}</div>`
  + sec('Что делать', `<ol>${plan(r, f, false).map(x => `<li>${x}</li>`).join('')}</ol>`)
  + sec('Ошибки', table('errors', ['Код', 'Что это и где', 'Что проверить'], f.map(x => [`${code(x.code)}<br>${b(x.level > 1 ? 'bad' : 'warn', levelText(x))}`, `${name(x)}<br>${esc(x.where)}, ${stateText(x)}`, `<ol>${x.steps.map(s => `<li>${s}</li>`).join('')}</ol>`])))
  + sec('Не прочитано', list(g))
  + (d && (d.added.length || d.gone.length) ? sec('С прошлой проверки ' + esc(nice(d.date)), (d.added.length ? `<p>Появились: ${d.added.map(code).join(', ')}</p>` : '') + (d.gone.length ? `<p>Исчезли: ${d.gone.map(code).join(', ')}</p>` : '')) : '')
  + sec('Аккумулятор и генератор', table('pair', [], e ? ['rest', 'min', 'run'].map(k => { const [t, x, c] = volts(k, e[k]); return [t, b(c, x)]; }) : [['Напряжение у разъёма при включённом зажигании', b(voltNote(r.volt)[1], (r.volt == null ? '' : fmt(r.volt) + '\u00a0В, ') + voltNote(r.volt)[0])]]))
  + sec('Показатели', table('values', ['', 'Зажигание включено', 'Двигатель работает'], PIDS.filter(p => (r.values[p] ?? (e && e.values[p])) != null).map(p => [F[p][0], val(r.values, p), val(e && e.values, p, true)])))
  + sec('Стандартные коды', table('pair', [], [...std, ...(e && !e.old ? [['после пуска двигателя', e.codes.length ? e.codes.map(c => code(c.code)).join(', ') : e.ok ? 'новых нет' : b('warn', 'прочитаны не полностью')]] : []), ...(r.ready ? [['лампа Check Engine', r.ready.lamp ? b('bad', 'включена') : b('ok', 'выключена')]] : [])]))
  + (r.frame.code ? sec('Когда появилась ' + esc(r.frame.code), table('pair', [], PIDS.filter(p => r.frame[p] != null).map(p => [F[p][0], val(r.frame, p)]))) : '')
  + (r.ready ? sec('Самопроверка систем', table('pair', [], r.ready.tests.map(t => [t[0], t[1] ? b('ok', 'пройдена') : b('warn', 'не завершена')]))) : '')
  + sec('Блоки', table('blocks', ['Блок', 'Адрес', 'Деталь и программа', 'Итог'], r.blocks.map(x => [esc(title(x)), code(x.req + '/' + x.res), esc([x.name, x.part, x.soft].filter(Boolean).join(', ')) || '<span class="dim">не сообщил</span>', x.ok ? `ошибок ${x.codes.filter(c => c.fault).length}, всего записей ${x.codes.length}` : b('bad', 'не прочитан: ' + esc(x.why))])))
  + sec('Все записи блоков', table('records', ['Блок', 'Код', 'Значение', 'Состояние', 'Статус'], records))
  + r.clears.map(c => sec('Стирание, ' + esc(longDate(c.at)), table('clears', ['Где', 'Было', 'Итог'], [...c.blocks.map(x => { const y = r.blocks.find(z => z.req === x.req); return [esc(y ? title(y) : x.req), x.before.map(code).join(', '), !x.done ? b('bad', 'не стёрто: ' + esc(x.why)) : !x.after ? b('bad', 'не удалось перепроверить') : x.after.length ? b('bad', 'вернулись: ') + x.after.map(code).join(', ') : b('ok', 'чисто')]; }),
    ...(c.obd ? [['Стандартные коды', (c.obd.before || []).map(code).join(', '), !c.obd.done ? b('bad', 'машина не подтвердила') : !c.obd.after ? b('bad', 'не удалось перепроверить') : c.obd.after.length ? b('bad', 'вернулись: ') + c.obd.after.map(code).join(', ') : b('ok', 'чисто')]] : [])]))).join('')
  + sec('Границы проверки', list(limits(r)))
  + sec('Технические сведения', `<p class="dim">Адаптер: ${esc(r.adapter)}${r.weak && r.weak.length ? ', не понимает ' + esc(r.weak.join(', ')) + ', длинные ответы собраны вручную' : ''}. Протокол: ${esc(r.proto || 'не определён')}. Программа «Проверка авто» ${VERSION}. Советы общие и не заменяют осмотр в сервисе.</p>`)
  + (withLog && r.log ? `<details><summary>Журнал обмена с машиной</summary><pre>${esc(r.log)}</pre></details>` : '');
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(reportName(r))}</title><style>${REPORT_CSS}</style></head><body>${body}</body></html>`;
}
function text(r) {
  const f = collect(r), v = verdict(r), e = r.engine;
  return [`${r.car || 'Автомобиль'}, проверка ${nice(r.date)}${r.demo ? ' (ДЕМО)' : ''}`, v.head + (v.full ? '' : '. ПРОВЕРКА НЕПОЛНАЯ'), `VIN: ${r.vin ? '…' + r.vin.slice(-4) : 'не прочитан'}. Напряжение: ${r.volt ?? '-'} В`,
    ...(e ? ['rest', 'min', 'run'].map(k => volts(k, e[k]).slice(0, 2).join(': ')) : []), '',
    ...f.map(x => { const y = explain(x.code, x.gm, x.haval); return `${x.code} (${x.where}, ${stateText(x)}): ${y.title}${y.sub ? ', ' + y.sub : ''}`; }), '', 'Блоки:',
    ...r.blocks.map(b => `${b.req}/${b.res} ${title(b)}: ${b.ok ? 'ошибок ' + b.codes.filter(c => c.fault).length + (b.codes.length ? '; все записи: ' + b.codes.map(c => c.code + ' [' + hx(c.st) + ']').join(', ') : '') : 'не прочитан, ' + b.why}`), ...gaps(r).map(x => 'Не прочитано: ' + x), ...limits(r)].join('\n');
}
