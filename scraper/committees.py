"""Committee tracker: what each committee receives, reports, rejects and keeps waiting.

Every "Referido a Comisión(es)" event opens one referral per committee named in it, in the chamber the
measure is in at that moment. The referral closes at the first later event in the same chamber that names
that committee and is:
  - a report recommending approval ("Informe ... rendido", with or without amendments, or proposing
    confirmation of a nomination)
  - a final report (investigations: "Informe Final")
  - "Comisión no recomienda aprobación"
  - "Relevado de Comisión(es)" (the chamber took the measure away from the committee)
If none happens, the referral is still open when the measure is still waiting in that chamber, or
"no report" when the measure moved on or ended without that committee reporting
(common for committees named second).

Output: web/data/committees.json
"""
import json
import re
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "data" / "committees.json"

FAV = re.compile(r"informe.*(rendido|proponiendo)|informe final rendido", re.I)
PARTIAL = re.compile(r"parcial", re.I)
UNFAV = re.compile(r"no recomienda", re.I)
RELIEVED = re.compile(r"^relevado", re.I)
WAITING = {"filed", "in_committee"}


def chamber_hint(name):
    n = name.lower()
    if "senado" in n:
        return "Senado"
    if "cámara" in n or "camara" in n:
        return "Cámara"
    return None


def slug(s):
    s = s.lower()
    for a, b in zip("áéíóúüñ", "aeiouun"):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def days(a, b):
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def apply(measures, stats, today=None):
    today = today or str(date.today())
    refs = []  # one per (measure, chamber, committee) referral
    for m in measures:
        ch = m["chamber"] or ("Senado" if m["code"] == "NM" else None)
        open_ = {}
        for e in m["events"]:
            h = chamber_hint(e["name"])
            if h and re.search(r"lectura|aparece|remitido|calendario|votaci", e["name"], re.I):
                ch = h
            coms = e.get("committees") or []
            if e["name"].startswith("Referido") or e["name"].startswith("Devuelto"):
                for c in coms:
                    if (ch, c) not in open_:
                        r = {"m": m, "chamber": ch, "com": c, "start": e["date"], "end": None, "outcome": None}
                        open_[(ch, c)] = r
                        refs.append(r)
                continue
            outcome = ("unfavorable" if UNFAV.search(e["name"]) else "relieved" if RELIEVED.search(e["name"])
                       else "reported" if FAV.search(e["name"]) and not PARTIAL.search(e["name"]) else None)
            if not outcome:
                continue
            for c in coms:
                r = open_.pop((ch, c), None)
                if r:
                    r["end"], r["outcome"] = e["date"], outcome
        for r in open_.values():
            still = m["status"] in WAITING and r["chamber"] == ch
            r["outcome"] = "open" if still else "no_report"

    by = defaultdict(list)
    for r in refs:
        by[(r["chamber"], r["com"])].append(r)
    for m in measures:
        m["committee_refs"] = []
    for r in refs:
        r["m"]["committee_refs"].append({
            "slug": slug(f"{r['chamber']} {r['com']}"), "name": r["com"], "chamber": r["chamber"], "outcome": r["outcome"],
            "start": r["start"], "end": r["end"], "days": days(r["start"], r["end"] or today)})

    out = []
    for (ch, com), rs in by.items():
        oc = Counter(r["outcome"] for r in rs)
        closed = [days(r["start"], r["end"]) for r in rs if r["end"] and r["outcome"] in ("reported", "unfavorable")]
        waiting = sorted((r for r in rs if r["outcome"] == "open"), key=lambda r: r["start"])
        out.append({
            "slug": slug(f"{ch} {com}"), "name": com, "chamber": ch,
            "referred": len(rs), "measures": len({r["m"]["id"] for r in rs}),
            "reported": oc["reported"], "unfavorable": oc["unfavorable"], "relieved": oc["relieved"],
            "open": oc["open"], "no_report": oc["no_report"],
            "median_days": round(median(closed)) if closed else None,
            "open_over_180": sum(1 for r in waiting if days(r["start"], today) > 180),
            "codes": dict(Counter(r["m"]["code"] for r in rs).most_common()),
            "waiting": [{"id": r["m"]["id"], "since": r["start"], "days": days(r["start"], today)} for r in waiting],
            "recent": [{"id": r["m"]["id"], "date": r["end"], "outcome": r["outcome"], "days": days(r["start"], r["end"])}
                       for r in sorted((r for r in rs if r["end"]), key=lambda r: r["end"], reverse=True)[:30]],
        })
    out.sort(key=lambda c: -c["referred"])
    OUT.write_text(json.dumps(out, ensure_ascii=False))
    stats["committees_summary"] = {
        "n": len(out), "referrals": len(refs), "as_of": today,
        "open": sum(c["open"] for c in out), "open_over_180": sum(c["open_over_180"] for c in out),
        "median_days": round(median([days(r["start"], r["end"]) for r in refs if r["end"] and r["outcome"] in ("reported", "unfavorable")])),
    }
    return out


if __name__ == "__main__":
    ms = json.loads((ROOT / "data" / "measures.json").read_text())
    st = {}
    cs = apply(ms, st)
    print(st["committees_summary"])
    for c in cs[:15]:
        print(f"{c['chamber']:7s} {c['name'][:55]:55s} ref={c['referred']:4d} rep={c['reported']:4d} unf={c['unfavorable']:3d} rel={c['relieved']:3d} open={c['open']:4d} noRep={c['no_report']:4d} med={c['median_days']}")
    print(Counter(c["chamber"] for c in cs))
