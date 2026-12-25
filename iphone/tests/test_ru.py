"""Проверка русского перевода кодов: образцы и общие правила для всех переводов."""
import re
import sqlite3
import sys
import unittest
from pathlib import Path

H = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(H / "iphone"))
from ru import EXACT, _norm, translate  # noqa: E402

ROWS = sqlite3.connect(H / "data/dtc_codes.db").execute(
    "select code,description from dtc_definitions where manufacturer in ('GENERIC','CADILLAC') and locale='en'").fetchall()
DONE = [(c, en, ru) for c, en in ROWS if (ru := translate(c, en))]
WORDS = {"EGR", "ABS", "CAN", "VIN", "ACC", "ON", "OFF", "START", "RUN", "Check", "Engine", "BCM", "GPS", "X-Y", "SCR"}


class Перевод(unittest.TestCase):
    def test_образцы(self):
        for code, en, ru in (
            ("P0301", "Cylinder 1 Misfire Detected", "Пропуски зажигания в цилиндре 1"),
            ("C0035", "Right Front Wheel Speed Sensor Supply", "Датчик скорости переднего правого колеса: неисправность питания"),
            ("C0501", "Left Front Wheel Speed Sensor A Range/Performance", "Датчик скорости переднего левого колеса A: показания вне нормы"),
            ("P2237", "O2 Sensor Positive Current Control Circuit/Open Bank 1 Sensor 1", "Датчик кислорода, цепь положительного тока (ряд 1, датчик 1): неисправность или обрыв цепи управления"),
            ("P2787", "Clutch A Temperature Too High", "Сцепление A: перегрев"),
            ("P250F", "Engine Oil Level Too Low", "Слишком низкий уровень масла двигателя"),
            ("P3401", "Cylinder 1 Deactivation/Intake Valve Control Circuit/Open", "Отключение цилиндра 1 (впускной клапан): неисправность или обрыв цепи управления"),
            ("B0071", "First Row Center Seat Belt Pretensioner Deployment Control", "Преднатяжитель ремня в первом ряду по центру: неисправность цепи срабатывания"),
            ("U0031", "Vehicle Communication Bus A (+) Low", "Шина связи блоков A, провод (+): слишком низкий сигнал"),
            ("U0565", "Invalid Data Received From Camera Module - Rear", "Неверные данные: обмен с камерой (задней)"),
            ("U0113", "Lost Communication With Emissions Critical Control Information", None),
            ("P2DCC", "Starter/Generator Position Sensor Correlation", None),
            ("PXXXX", "Some Unknown Widget Circuit Low", None)):
            self.assertEqual(translate(code, en), ru, en)

    def test_доля(self):
        self.assertGreater(len(DONE), 6500)

    def test_без_английских_слов(self):
        bad = [(c, ru) for c, _, ru in DONE if any(len(w) > 1 and w not in WORDS for w in re.findall(r"[A-Za-z][A-Za-z-]+", ru))]
        self.assertEqual(bad, [])

    def _край(self, конец, нужно, нельзя, кроме=()):
        bad = []
        for c, en, ru in DONE:
            s = re.sub(r"( bank \d| sensor \d)+$", "", _norm(en))
            if c in EXACT or not re.search(конец, s) or any(x in s for x in кроме): continue
            if not re.search(нужно, ru) or re.search(нельзя, ru.rsplit(": ", 1)[-1]): bad.append((c, en, ru))
        self.assertEqual(bad, [])

    def test_низкий_не_путается_с_высоким(self):
        self._край(r" low$", r"низк|мал|слаб|нижн|ниже", r"высок|больш|верхн|выше", ("4wd) low",))
        self._край(r" high$", r"высок|больш|верхн|выше|перегрев|перегруз", r"низк|мал|слаб|нижн|ниже", ("low pressure fuel",))

    def test_состояние(self):
        self._край(r"stuck open$", r"не закрывается", r"не открывается")
        self._край(r"stuck closed?$", r"не открывается", r"не закрывается")
        self._край(r"stuck (off|disengaged)$", r"не включается", r"не выключается")
        self._край(r"stuck (on|engaged)$", r"не выключается", r"не включается")
        self._край(r"circuit/open$", r"обрыв", r"замыкание")

    def test_стороны_и_номера(self):
        bad = []
        for c, en, ru in DONE:
            if c in EXACT: continue
            s = _norm(en)
            for a, b in (("left", r"лев|слева"), ("right", r"прав|справа"), ("intake", r"впуск|воздух"), ("exhaust", r"выпускн|выхлоп|EGR|горн"), ("driver seat", r"водител"), ("passenger seat", r"пассажир")):
                if re.search(rf"\b{a}\b", s) and "exhaust gas recirc" not in s and not re.search(b, ru, re.I): bad.append((c, en, ru))
            num = lambda x: sorted(re.findall(r"(?<![\w(])\d{1,2}(?![\w])", x))
            words = {"first row": "1", "second row": "2", "third row": "3"}
            if num(s) != num(ru) and not any(w in s for w in words) and "4wd" not in s and "volt" not in s: bad.append((c, en, ru))
        self.assertEqual(bad, [])


if __name__ == "__main__":
    unittest.main()
