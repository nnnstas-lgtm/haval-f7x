// Имитация адаптера и машины: для режима «Демо» и для проверок.
const DEMO = {
  '7E0': { res: '7E8', name: 'ECM', codes: '0301002F0420002C' },
  '7E1': { res: '7E9', name: 'TCU', codes: '' },
  '733': { res: '7B3', name: 'ABS/ESP', codes: 'C1000409' + 'C1218708' },
  '744': { res: '7C4', name: 'BCM', codes: '9234112F' } };
const DEMO_GM = { // коды хранятся как «код, признак, статус»
  '7E0': { res: '7E8', name: '', codes: '03010012' + '04420010' }, '7E2': { res: '7EA', name: '', codes: '' },
  '241': { res: '641', name: '', codes: '95900212' }, '243': { res: '643', name: '', codes: '40355A10' } };
class FakeCar {
  constructor(o = {}) {
    Object.assign(this, { ecus: JSON.parse(JSON.stringify(DEMO)), rpm: 0, volt: '12.4V', saved: '03010420', pending: '', permanent: '', busy: [], vin: 'LGWTEST0000000001', off: 0,
      stuck: '9234112F', delay: 0, sent: [] }, o);
    if (this.gm) { this.ecus = o.ecus || JSON.parse(JSON.stringify(DEMO_GM)); this.vin = o.vin || '1GYS4TES5GR000001'; this.stuck = '95900212'; }
    this.reset();
  }
  reset() { this.caf = this.cfc = 1; this.al = 0; this.sh = '7DF'; this.cf = 0x7E8; this.cm = 0x7F8; this.fc = null; this.fcm = 0; this.rest = null; }
  hears(l) { return !/^[0-7][0-9A-F]{4,}$/.test(l) || (parseInt(l.slice(0, 3), 16) & this.cm) === (this.cf & this.cm); }
  async write(s) {
    const c = s.trim(); this.sent.push([this.sh, c]);
    if (this.dieAt === this.sh) { this.onClose(); return; }
    if (this.mute) return;
    if (this.onCommand) this.onCommand(this.sh, c);
    let l = this.answer(c);
    if (!c.startsWith('AT')) { l = l.filter(x => this.hears(x)); if (!l.length) l = ['NO DATA']; }
    const out = l.join('\r') + '\r\r>';
    setTimeout(() => { for (let i = 0; i < out.length; i += 20) this.onData(out.slice(i, i + 20)); }, this.delay);
  }
  frames(id, h) {
    const n = h.length / 2;
    if (n < 8) return [id + hexw(n, 2) + h];
    const out = [id + hexw(0x1000 | n, 4) + h.slice(0, 12)];
    for (let i = 12, k = 1; i < h.length; i += 14, k++) out.push(id + hexw(0x20 | k & 15, 2) + h.slice(i, i + 14).padEnd(14, '0'));
    return out;
  }
  // Длинный ответ идёт дальше первого кадра, только когда его адресу разрешили продолжать.
  long(e, h) {
    const f = this.frames(e.res, h), own = hexw(parseInt(e.res, 16) - 8, 3);
    if (f.length < 2) return f;
    if (this.drop && f.length > 2) f.splice(1, 1);
    if (this.cfc && (this.fcm === 1 ? this.fc : own) === this.sh) return f;
    this.rest = [this.sh, f.slice(1)]; return f.slice(0, 1);
  }
  answer(c) {
    if (c.startsWith('AT')) {
      const a = c.slice(2), any = x => [].concat(x || []).some(p => a.startsWith(p)), n3 = parseInt(a.slice(2), 16);
      if (any(this.unsupported)) return ['?'];
      if (any(this.lies)) return ['OK']; // копия соглашается, но ничего не делает
      if (a === 'Z') this.reset();
      if (a === 'I' || a === 'Z') return ['ELM327 v1.5'];
      if (a === 'RV') return [this.volt];
      if (a === 'DPN') return ['A6'];
      if (a === 'MA') return this.busy.map(b => b + '0102030405060708');
      if (a.startsWith('SH')) this.sh = a.slice(2);
      if (a.startsWith('CAF')) this.caf = +a[3];
      if (/^CFC\d$/.test(a)) this.cfc = +a[3];
      if (a === 'AL') this.al = 1;
      if (/^CF[0-9A-F]{3}$/.test(a)) this.cf = n3;
      if (/^CM[0-9A-F]{3}$/.test(a)) this.cm = n3;
      if (a.startsWith('FCSH')) this.fc = a.slice(4);
      if (a.startsWith('FCSM')) this.fcm = +a.slice(4);
      return ['OK'];
    }
    if (this.sh === '7DF') return this.obd(c);
    if (!this.caf && c.length > 14 && !this.al) return ['?'];
    if (this.gm) return this.gmlan(c);
    if (!this.caf) {
      if (c.startsWith('30')) { const r = this.rest; this.rest = null; return r && r[0] === this.sh ? r[1] : ['NO DATA']; }
      c = c.slice(2, 2 + 2 * parseInt(c.slice(0, 2), 16));
    }
    if (this.sh === '760' && c === '3E00') return Object.values(this.ecus).map(e => e.res + '027E00');
    const e = this.ecus[this.sh];
    if (!e) return ['NO DATA'];
    if (c === '3E00') { if (this.glitch === this.sh) { this.glitch = null; return ['<RX ERROR']; } return this.frames(e.res, '7E00'); }
    if (c === '1003' || c === '1001') { e.session = c === '1003'; return this.frames(e.res, '50' + c.slice(2) + '003201F4'); }
    if (e.needSession && !e.session && /^1[49]/.test(c)) return this.frames(e.res, '7F' + c.slice(0, 2) + '7F');
    if (c === '1902FF' || c === '190209') {
      if (e.refuse) return this.frames(e.res, '7F19' + e.refuse);
      return [...this.frames(e.res, '7F1978'), ...this.long(e, '5902FF' + e.codes)];
    }
    if (c === '14FFFFFF') {
      if (e.noClear) return this.frames(e.res, '7F1422');
      e.codes = e.codes.includes(this.stuck) ? this.stuck : '';
      return this.frames(e.res, '54');
    }
    if (c === '22F197') return this.long(e, '62F197' + [...e.name].map(x => hexw(x.charCodeAt(0), 2)).join(''));
    return this.frames(e.res, '7F' + c.slice(0, 2) + '31');
  }
  gmlan(c) {
    const e = this.ecus[this.sh], n = parseInt(this.sh, 16), list = hexw(this.sh[0] === '7' ? n - 0x1F8 : n + 0x300, 3);
    if (!e) return ['NO DATA'];
    if (this.caf === 0) {
      if (c !== '03A9811200000000' || e.silent) return ['NO DATA'];
      const out = (e.codes.match(/.{8}/g) || []).map(x => list + '81' + x);
      return e.cut ? out.slice(0, 1) : [...out, list + '81000000FF'];
    }
    if (c === '3E') return this.frames(e.res, '7E');
    if (c === '04') { if (this.sh === '7E0') this.saved = ''; e.codes = e.codes.includes(this.stuck) ? this.stuck : ''; return this.frames(e.res, '44'); }
    return this.frames(e.res, '7F' + c.slice(0, 2) + '11');
  }
  obd(c) {
    if (c === '0100' && this.off > 0) { this.off--; return ['SEARCHING...', 'UNABLE TO CONNECT']; }
    if (c === '04') { this.saved = this.pending = ''; this.fresh = true; if (this.gm) this.ecus['7E0'].codes = ''; return ['7E80144']; }
    const lst = (m, s) => m + hexw(s.length / 4, 2) + s, run = this.rpm > 0;
    const t = { '0100': '4100BE3EA813', '0120': '412080020001', '0140': '414044000010', '0902': '490201' + [...this.vin].map(x => hexw(x.charCodeAt(0), 2)).join(''),
      '03': lst('43', this.saved), '07': lst('47', this.pending), '0A': lst('4A', this.permanent),
      '0101': '4101' + (this.saved ? '82' : '00') + '0765' + (this.fresh ? '65' : '04'), '0104': run ? '410438' : '410400', '0105': '41055F', '0106': '410682', '0107': '410789',
      '010B': run ? '410B23' : '410B62', '010C': '410C' + hexw(this.rpm * 4, 4), '010D': '410D00', '010F': '410F3C', '0111': '411126', '011F': run ? '411F0014' : '411F0000', '0121': this.fresh ? '41210000' : '41210025',
      '012F': '412F80', '0131': '413101F4', '0142': '4142' + hexw(Math.round(parseFloat(this.volt) * 1000), 4), '0146': '41462D', '015C': '415C5A',
      '020200': '4202000301', '020C00': '420C000C80', '020D00': '420D0000', '020500': '4205005A', '020400': '42040040' };
    return t[c] ? ['SEARCHING...', ...this.frames('7E8', t[c])] : ['NO DATA'];
  }
}
// Как в жизни: зажигание выключено, затем двигатель работает, его глушат, идёт проверка, потом пуск с просадкой.
function scenario(car, short) {
  let rpms = 0, polls = 0, read = false; const old = car.onCommand;
  if (!short) { car.off = 3; car.rpm = 900; }
  car.onCommand = (sh, c) => {
    if (old) old(sh, c);
    if (c === '010C' && ++rpms === 3 && !read) car.rpm = 0;
    if (/^(0?3?1902FF|03A98112)/.test(c)) { read = true; polls = 0; }
    if (read && c === 'ATRV') { polls++; if (polls === 8) car.volt = '10.1V'; if (polls === 12) { car.rpm = 800; car.volt = '14.1V'; } }
  };
  return car;
}
function hexw(n, w) { return n.toString(16).toUpperCase().padStart(w, '0'); }
if (typeof module !== 'undefined') module.exports = { FakeCar, scenario };
