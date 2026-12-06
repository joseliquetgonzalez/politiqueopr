"""Download and parse a closed cuatrienio (it no longer changes, so this runs once, not nightly).

  python scraper/past_term.py 2021-2024 136621 146592     # id range from tools/term_bounds.py

Raw pages: data/terms/<term>/raw/<id>.html  (resumable)
Output:    data/terms/<term>/measures.json  (only measures whose page says that cuatrienio)
"""
import concurrent.futures as cf
import json
import sys
from pathlib import Path

import sutra

ROOT = Path(__file__).resolve().parent.parent


def main(term, lo, hi):
    base = ROOT / "data" / "terms" / term
    raw = base / "raw"
    raw.mkdir(parents=True, exist_ok=True)
    ids = [str(i) for i in range(lo, hi + 1)]
    todo = [i for i in ids if not (raw / f"{i}.html").exists() and not (raw / f"{i}.missing").exists()]
    print(f"{term}: {len(ids)} ids, {len(todo)} to download", flush=True)

    def one(mid):
        html = sutra.get(f"{sutra.BASE}/medidas/{mid}")
        if html:
            (raw / f"{mid}.html").write_text(html, encoding="utf-8")
        else:
            (raw / f"{mid}.missing").write_text("")
        return mid

    done = 0
    with cf.ThreadPoolExecutor(4) as ex:
        for _ in ex.map(one, todo):
            done += 1
            if done % 250 == 0:
                print(f"  {done}/{len(todo)}", flush=True)

    out, other, bad = [], 0, 0
    for mid in ids:
        f = raw / f"{mid}.html"
        if not f.exists():
            continue
        m = sutra.parse_detail(mid, f.read_text(encoding="utf-8"))
        if not m:
            bad += 1
        elif m["cuatrienio"] != term:
            other += 1
        else:
            out.append(m)
    (base / "measures.json").write_text(json.dumps(out, ensure_ascii=False))
    print(f"parsed {len(out)} measures of {term} ({other} from other terms, {bad} unparseable)", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]))
