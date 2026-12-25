#!/usr/bin/env python3
"""Собирает iphone/index.html: один файл с кодами и переводом."""
import json, sqlite3, sys
from pathlib import Path
H = Path(__file__).resolve().parent
sys.path.insert(0, str(H))
from ru import translate
rows = sqlite3.connect(H.parent / "data/dtc_codes.db").execute(
    "select code,description from dtc_definitions where manufacturer='GENERIC' and locale='en' order by 1")
db = {c: [d] if not (r := translate(c, d)) else [d, r] for c, d in rows}
gm = {c: d for c, d in sqlite3.connect(H.parent / "data/dtc_codes.db").execute(
    "select code,description from dtc_definitions where manufacturer='CADILLAC' and locale='en' order by 1") if c not in db}
gm = {c: [d] if not (r := translate(c, d)) else [d, r] for c, d in gm.items()}
src = lambda n: (H / "src" / n).read_text("utf-8")
data = json.dumps(db, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
page = src("page.html")
for key, val in (("/*CSS*/", src("style.css")), ("/*DB*/", f"const DB={data};const DBGM={json.dumps(gm, ensure_ascii=False, separators=(chr(44), chr(58))).replace(chr(60) + chr(47), chr(60) + chr(92) + chr(47))};"),
                 ("/*JS*/", "\n".join(map(src, ("core.js", "car.js", "advice.js", "report.js", "app.js"))))):
    assert page.count(key) == 1
    page = page.replace(key, val)
(H / "index.html").write_text(page, "utf-8")
print(f"Cadillac {len(gm)}, кодов {len(db)}, на русском {sum(len(v) > 1 for v in db.values())}, файл {len(page.encode()) // 1024} КБ")
if "--sample" in sys.argv:
    import random
    random.seed(4)
    for c, v in sorted(random.sample([x for x in db.items() if len(x[1]) > 1], 60)): print(c, "|", v[0], "|", v[1])
