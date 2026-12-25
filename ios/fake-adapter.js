// Имитация адаптера Wi-Fi для проверки: node fake-adapter.js haval|gm журнал
const net = require('net'), fs = require('fs'), { FakeCar } = require('../iphone/src/car.js');
const [, , kind, log] = process.argv;
net.createServer(s => {
  const car = new FakeCar({ gm: kind === 'gm' }); let buf = '';
  car.onData = d => s.write(d); car.onClose = () => s.destroy();
  s.on('error', () => {}); s.setNoDelay(true);
  s.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\r')) >= 0) { const c = buf.slice(0, i); buf = buf.slice(i + 1); fs.appendFileSync(log, car.sh + ' ' + c + '\n'); car.write(c); } });
}).listen(35000, '127.0.0.1');
