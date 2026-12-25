"""Таблица кодов GM: формат, перевод без путаницы сторон и состояний, попадание в собранную страницу."""
import json
import re
import sys
import unittest
from pathlib import Path

H = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(H))
import gm  # noqa: E402

WORDS = {"ABS", "AWD", "ACC", "RAP", "RUN", "CRANK", "OFF", "SET", "RES", "VIN", "LIN", "CAN", "GPS", "OnStar", "Bluetooth"}


class ТаблицаGM(unittest.TestCase):
    def test_формат(self):
        self.assertEqual([r for r in gm.ROWS if len(r) != 4 or not re.fullmatch(r"[PCBU][0-3][0-9A-F]{3}", r[0]) or not re.search("[а-я]", r[2])], [])
        codes = [r[0] for r in gm.ROWS]
        self.assertEqual(sorted({c for c in codes if codes.count(c) > 1}), [])
        self.assertEqual([c for c in gm.SLEEP if not re.fullmatch(r"[BCU][0-3][0-9A-F]{3}", c)], [])
        self.assertEqual([k for k, v in gm.SIGNS.items() if not re.fullmatch("[0-9A-F]{2}", k) or not v], [])
        self.assertGreater(len(gm.SIGNS), 80)

    def test_без_английских_слов(self):
        self.assertEqual([(c, ru) for c, _, ru, _ in gm.ROWS if any(len(w) > 1 and w not in WORDS for w in re.findall(r"[A-Za-z]+", ru))], [])

    def test_смысл_совпадает(self):
        rules = ((r"\b(Left|LF|LR)\b", r"\b(Right|RF|RR)\b", r"лев|слева", r"прав[ыоа]|справа"), (r"\b(Right|RF|RR)\b", r"\b(Left|LF|LR)\b", r"прав[ыоа]|справа", r"лев|слева"),
                 (r"Stuck Open", r"$^", r"не закрывается", r"не открывается"), (r"Stuck Closed", r"$^", r"не открывается", r"не закрывается"),
                 (r"Stuck Off", r"$^", r"не включается", r"не выключается"), (r"Stuck On\b", r"$^", r"не выключается", r"не включается"),
                 (r"\bLow( Voltage| Duty Cycle| Frequency|$| -| \(Bank)", r"High Side|4 Low|Open/Low", r"низк", r"высок"), (r"\bHigh( Voltage| Duty Cycle| Frequency|$| \(Bank)", r"Low Side|[24] High", r"высок|перегрев", r"низк"),
                 (r"Short(ed)?\b", r"$^", r"замыкание", r"обрыв"), (r"Up (Switch|Control)", r"Tap|And", r"вверх|подъём", r"вниз|опуск"), (r"Down (Switch|Control)", r"Tap|And", r"вниз|опуск", r"вверх|подъём"),
                 (r"Forward", r"$^", r"вперёд", r"назад"), (r"Rearward", r"$^", r"назад", r"вперёд"), (r"\b(Driver) (Front|Pret)", r"$^", r"водител", r"пассажир"), (r"^Passenger (Front|Pret)", r"$^", r"пассажир", r"водител"))
        bad = []
        for c, en, ru, _ in gm.ROWS:
            for need, skip, yes, no in rules:
                if re.search(need, en) and not re.search(skip, en) and (not re.search(yes, ru.lower()) or re.search(no, ru.lower())): bad.append((c, en, ru))
            front, rear = re.search(r"\b(LF|RF|Front)\b", en), re.search(r"\b(LR|RR|Rear)\b", en)
            if re.search(r"Left|Right|\b[LR][FR]\b", en) and front and not rear and not re.search("перед", ru.lower()): bad.append((c, en, ru))
            if re.search(r"Left|Right|\b[LR][FR]\b", en) and rear and not front and not re.search("задн|сзади", ru.lower()): bad.append((c, en, ru))
        self.assertEqual(bad, [])

    def test_номера(self):
        num = lambda s: sorted(re.findall(r"(?<![\w])\d(?![\w/])", s))
        words = lambda s: s.replace("Third", "3").replace("третьего", "3")
        self.assertEqual([(c, en, ru) for c, en, ru, _ in gm.ROWS if num(words(en)) != num(words(ru)) and not re.search(r"LIN Bus 1 Lost|[24] (High|Low)", en)], [])

    def test_страница_собрана_из_этой_таблицы(self):
        page = (H / "index.html").read_text("utf-8")
        data = json.JSONDecoder().raw_decode(page, page.index("const DBGM=") + len("const DBGM="))[0]
        self.assertEqual({c: data.get(c) for c, *_ in gm.ROWS}, {c: [en, ru, n] for c, en, ru, n in gm.ROWS})


if __name__ == "__main__":
    unittest.main()
