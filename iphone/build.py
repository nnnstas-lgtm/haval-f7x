#!/usr/bin/env python3
"""Собирает iphone/index.html: один файл с кодами и переводом."""
import json, sqlite3, sys
from pathlib import Path
H = Path(__file__).resolve().parent
sys.path.insert(0, str(H))
import gm
from ru import translate
rows = sqlite3.connect(H.parent / "data/dtc_codes.db").execute(
    "select code,description from dtc_definitions where manufacturer='GENERIC' and locale='en' order by 1")
db = {c: [d] if not (r := translate(c, d)) else [d, r] for c, d in rows}
old = {c: [d, translate(c, d) or "", 3] for c, d in sqlite3.connect(H.parent / "data/dtc_codes.db").execute(
    "select code,description from dtc_definitions where manufacturer='CADILLAC' and locale='en' order by 1") if c not in db}
cars = old | {c: [en, r, n] for c, en, r, n in gm.ROWS}
src = lambda n: (H / "src" / n).read_text("utf-8")
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
page = src("page.html")
for key, val in (("/*CSS*/", src("style.css")), ("/*DB*/", f"const DB={js(db)};const DBGM={js(cars)};const SUBGM={js(gm.SIGNS)};const SLEEP={js(gm.SLEEP)};"),
                 ("/*JS*/", "\n".join(map(src, ("core.js", "car.js", "advice.js", "report.js", "app.js"))))):
    assert page.count(key) == 1
    page = page.replace(key, val)
(H / "index.html").write_text(page, "utf-8")
print(f"GM {len(gm.ROWS)} и старых Cadillac {len(cars) - len(gm.ROWS)}, кодов {len(db)}, на русском {sum(len(v) > 1 for v in db.values())}, файл {len(page.encode()) // 1024} КБ")
if "--sample" in sys.argv:
    import random
    random.seed(4)
    for c, v in sorted(random.sample([x for x in db.items() if len(x[1]) > 1], 60)): print(c, "|", v[0], "|", v[1])
