// Имитация адаптера Wi-Fi и машины «как в жизни»: node fake-adapter.js haval|gm журнал
const net = require('net'), fs = require('fs'), { FakeCar, scenario } = require('../iphone/src/car.js');
const [, , kind, log] = process.argv, car = scenario(new FakeCar({ gm: kind === 'gm' }));
net.createServer(s => {
  let buf = '', turn = new Promise(r => setTimeout(r, 1500)); // дешёвый адаптер после подключения отвечает не сразу
  car.onData = d => s.writable && s.write(d); car.onClose = () => s.destroy();
  s.on('error', () => {}); s.setNoDelay(true);
  s.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\r')) >= 0) { const c = buf.slice(0, i); buf = buf.slice(i + 1); turn = turn.then(() => { fs.appendFileSync(log, car.sh + ' ' + c + '\n'); return car.write(c); }); } });
}).listen(35000, '127.0.0.1');
