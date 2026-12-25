#!/bin/bash
# Прогон в симуляторе: приложение само подключается к имитации адаптера, проверяет машину и сохраняет отчёт.
# check.sh [UDID симулятора]
set -euo pipefail
cd "$(dirname "$0")/.."
id=${1:-$(xcrun simctl list devices available | grep -E 'iPhone (17|16|15)' | head -1 | grep -oE '[0-9A-F-]{36}')}
app=app.obd.carcheck
xcrun simctl boot "$id" 2>/dev/null || true; xcrun simctl bootstatus "$id" >/dev/null
xcrun simctl getenv "$id" SIMULATOR_MODEL_IDENTIFIER; xcrun simctl getenv "$id" SIMULATOR_RUNTIME_VERSION
xcrun simctl install "$id" ios/build/iphonesimulator/CarCheck.app
mkdir -p shots
tap="if(!window.q&&document.body.innerText.includes('Новых ошибок после пуска нет')){window.q=1;setTimeout(()=>document.getElementById('share').click(),6000)}"
for kind in haval gm; do
  node ios/fake-adapter.js $kind shots/$kind.log & server=$!
  sleep 1
  SIMCTL_CHILD_OBD_HOST=127.0.0.1 SIMCTL_CHILD_OBD_JS="$tap" xcrun simctl launch --terminate-running-process "$id" $app
  sleep 3; xcrun simctl io "$id" screenshot "shots/$kind-1.png"
  # второе чтение постоянных кодов: замер на заведённом двигателе закончен
  n=0; until [ "$(grep -c '^7DF 0A' shots/$kind.log 2>/dev/null || true)" -ge 2 ] || [ $n -ge 90 ]; do sleep 1; n=$((n+1)); done
  sleep 4; xcrun simctl io "$id" screenshot "shots/$kind-2.png"
  sleep 7; xcrun simctl io "$id" screenshot "shots/$kind-3.png"
  kill $server; [ $n -lt 90 ]
  [ "$(head -5 shots/$kind.log | grep -c 'ATZ$')" -eq 1 ] || { echo "первое подключение сорвалось: $kind"; exit 1; }
done
xcrun simctl launch --terminate-running-process "$id" $app; sleep 4; xcrun simctl io "$id" screenshot shots/home.png
# Система выгрузила страницу, пока приложение было свёрнуто: оно открывает её заново и само подключается.
node ios/fake-adapter.js haval shots/again.log & server=$!
sleep 1; SIMCTL_CHILD_OBD_HOST=127.0.0.1 xcrun simctl launch --terminate-running-process "$id" $app
sessions() { grep -A1 'ATI$' shots/again.log 2>/dev/null | grep -c 'ATZ$' || true; } # связь каждый раз начинается с этих двух команд
for want in 1 2; do
  n=0; until [ "$(sessions)" -ge $want ] || [ $n -ge 60 ]; do sleep 1; n=$((n+1)); done
  [ $n -lt 60 ] || { echo "нет подключения $want"; xcrun simctl io "$id" screenshot shots/again.png; exit 1; }
  [ $want = 2 ] || pkill -9 -f com.apple.WebKit.WebContent
done
sleep 2; xcrun simctl io "$id" screenshot shots/again.png; kill $server
cp -R "$(xcrun simctl get_app_container "$id" $app data)/Documents" shots/; ls -la shots/Documents
[ "$(ls shots/Documents/*.pdf | wc -l)" -eq 2 ]; [ "$(ls shots/Documents | grep -c html)" -eq 0 ]; [ "$(ls shots/Documents/*журнал.txt | wc -l)" -eq 2 ]
for f in shots/Documents/*.pdf; do swift ios/pdftext.swift "$f"; done | tr '\n' ' ' > shots/pdf.txt # без переносов: фраза может занять две строки
for w in 'P030100' 'Зарядка от генератора' '14,1' 'C00355A' 'левого переднего колеса' 'неправдоподобные показания' '16V651' 'Cadillac Escalade 2016' 'Границы проверки'; do grep -q "$w" shots/pdf.txt || { echo "нет в отчёте: $w"; exit 1; }; done
