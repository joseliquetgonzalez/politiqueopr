"""Compare cuatrienios month by month from the start of each term.

A past term is summarized once from data/terms/<term>/measures.json (see past_term.py) into
scraper/static/terms/<term>.json, which is committed: the nightly build only summarizes the current term.

  python scraper/terms.py 2021-2024      # write the static summary of a past term

Counted by event date, the same way in every term:
  law     first event named "Ley N-YYYY"
  jr      first "Res. Conj. N-YYYY" (joint resolution signed)
  veto    first "Veto Expreso" or "Veto de Bolsillo" (pocket veto: not signed in time)
"""
import json
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "scraper" / "static" / "terms"
BILLS = {"PC", "PS"}


def month_index(d, start_year):
    y, m = int(d[:4]), int(d[5:7])
    return (y - start_year) * 12 + (m - 1)


def first(m, pat):
    return next((e["date"] for e in m["events"] if e.get("date") and re.search(pat, e["name"])), None)


def summarize(ms, term, upto=None):
    start = int(term[:4])
    n = 48 if upto is None else month_index(upto, start) + 1
    keys = ("filed", "bills", "laws", "jr", "veto_express", "veto_pocket")
    s = {k: [0] * n for k in keys}
    days_by_month = [[] for _ in range(n)]
    t0 = date(start, 1, 1)
    offsets = {k: [] for k in keys}  # day of term of each event, for exact same-day comparisons
    law_days = []  # [day of term the law was signed, days from filing to law]
    topics_filed, topics_law, codes = Counter(), Counter(), Counter()

    def put(k, d):
        if d and d[:4].isdigit():
            i = month_index(d, start)
            if 0 <= i < n:
                s[k][i] += 1
                offsets[k].append((date.fromisoformat(d) - t0).days)
                return i
        return None

    for m in ms:
        codes[m["code"]] += 1
        put("filed", m["filed"])
        if m["code"] in BILLS:
            put("bills", m["filed"])
            for t in m.get("topics", []):
                topics_filed[t] += 1
        law = first(m, r"^Ley \d+-\d{4}")
        i = put("laws", law)
        if i is not None:
            for t in m.get("topics", []):
                topics_law[t] += 1
            if m["filed"]:
                dl = (date.fromisoformat(law) - date.fromisoformat(m["filed"])).days
                days_by_month[i].append(dl)
                law_days.append([(date.fromisoformat(law) - t0).days, dl])
        put("jr", first(m, r"^Res\.?\s*Conj\.?\s*\d"))
        put("veto_express", first(m, r"^Veto Expreso"))
        put("veto_pocket", first(m, r"^Veto de Bolsillo"))

    return {
        "term": term, "start": f"{start}-01-01", "months": n, "series": s,
        "days_to_law": days_by_month, "codes": dict(codes),
        "offsets": {k: sorted(v) for k, v in offsets.items()}, "law_days": sorted(law_days),
        "topics_filed": dict(topics_filed), "topics_law": dict(topics_law),
    }


def apply(measures, stats, today=None):
    today = today or str(date.today())
    cur_term = measures[0]["cuatrienio"]
    cur = summarize(measures, cur_term, upto=today)
    past = [json.loads(p.read_text()) for p in sorted(STATIC.glob("*.json"))]
    k = cur["months"]
    day = (date.fromisoformat(today) - date(int(cur_term[:4]), 1, 1)).days  # day of term today

    def at(t, upto_day):
        o = t["offsets"]
        days = [dl for d, dl in t["law_days"] if d <= upto_day]
        return {**{key: sum(1 for x in o[key] if x <= upto_day) for key in o},
                "median_days_to_law": round(median(days)) if days else None}

    def topics_at(t):  # topics are only known for the whole span summarized
        return {"filed": t["topics_filed"], "laws": t["topics_law"]}

    stats["terms"] = {
        "current": cur_term, "month": k, "day": day, "as_of": today,
        "terms": [
            {"term": t["term"], "months": t["months"], "same_point": at(t, day), "full": at(t, 10 ** 6),
             "series": t["series"], "topics": topics_at(t), "codes": t["codes"], "complete": t["months"] >= 48}
            for t in [cur] + past
        ],
    }
    return stats["terms"]


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import build  # reuse the topic classifier so both terms are labeled the same way

    term = sys.argv[1]
    ms = json.loads((ROOT / "data" / "terms" / term / "measures.json").read_text())
    for m in ms:
        m["topics"] = build.classify_topics(m)
    STATIC.mkdir(parents=True, exist_ok=True)
    out = summarize(ms, term)
    (STATIC / f"{term}.json").write_text(json.dumps(out, ensure_ascii=False))
    s = out["series"]
    print(term, {k: sum(v) for k, v in s.items()}, "codes", out["codes"])
