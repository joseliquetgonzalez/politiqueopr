"""General Fund budget, read from the joint resolutions that approve it.

For each fiscal year's General Fund budget resolution that both chambers approved:
  - total, votes in each chamber, signature, line-item veto (all from SUTRA events)
  - amendments approved later (resolutions that raise that year's total)
  - breakdown by sector and agency, parsed from the signed resolution (PDF text layer) or,
    if that is a scan, from the enrolled text both chambers approved (.docx)

The breakdown is published only if the parsed agency totals add up exactly to the total
stated in the document. Otherwise the page shows the total alone.

Output: web/data/budget.json
"""
import io
import json
import re
import urllib.parse
import zipfile
from pathlib import Path

import pdfplumber
import requests

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "data" / "raw" / "budget"
OUT = ROOT / "web" / "data" / "budget.json"
HEADERS = {"User-Agent": "politiqueo-civic-tracker/0.1 (open legislative data project)"}

GENERAL = re.compile(r"gastos ordinarios de funcionamiento de los programas y agencias que componen la Rama Ejecutiva", re.I)
AMEND = re.compile(r"enmendar la Resoluci[oó]n Conjunta del (?:Presupuesto General|Fondo General)[^.;]*?A[ñn]o Fiscal (\d{4})", re.I)
DONE = {"law", "joint_res_approved"}
AMT = re.compile(r"\$?\s*(\d{1,3}(?:,\d{3})+|\d+)\s*$")
BIG = re.compile(r"(\d{1,3}(?:,\d{3}){3,})")  # >= 1,000,000,000
ROMAN = {"I": 1, "V": 5, "X": 10, "L": 50}


def rom(x):
    return sum(-ROMAN[c] if i + 1 < len(x) and ROMAN[x[i + 1]] > ROMAN[c] else ROMAN[c] for i, c in enumerate(x))


def fetch(url):
    CACHE.mkdir(parents=True, exist_ok=True)
    name = re.sub(r"[^A-Za-z0-9._-]", "_", urllib.parse.unquote(url.rsplit("/", 1)[-1]))
    p = CACHE / name
    if not p.exists():
        u = url if url.startswith("http") else "https://" + url.split("://")[-1]
        r = requests.get(urllib.parse.quote(u, safe=":/"), headers=HEADERS, timeout=120)
        r.raise_for_status()
        p.write_bytes(r.content)
    return p


# ------------------------------------------------------------------ document -> (level, style, text) lines
def docx_lines(path):
    x = zipfile.ZipFile(path).read("word/document.xml").decode()
    out = []
    for p in re.findall(r"<w:p[ >].*?</w:p>", x, re.S):
        t = re.sub(r"<[^>]+>", "", p)
        t = re.sub(r"\s+", " ", t.replace("&amp;", "&").replace("&quot;", '"')).strip()
        if t:
            il = re.search(r'<w:ilvl w:val="(\d)"', p)
            st = re.search(r'<w:pStyle w:val="([^"]+)"', p)
            out.append((int(il.group(1)) if il else None, st.group(1) if st else "", t))
    return out


def pdf_lines(path):
    with pdfplumber.open(path) as pdf:
        txt = "\n".join(pg.extract_text() or "" for pg in pdf.pages)
    if len(txt) < 5000:
        return None  # scanned
    out, nxt = [], 1
    for t in txt.splitlines():
        t = t.strip()
        if not t or re.fullmatch(r"\d+", t):
            continue
        m = re.match(r"^([IVXL]+)\.\s*([^\d\s].*)$", t)
        if m and not AMT.search(t) and rom(m.group(1)) == nxt:
            nxt += 1
            out.append((0, "Heading1", m.group(2)))
            continue
        m = re.match(r"^(\d{1,2})\.\s+(\D.*)$", t)
        if m and not AMT.search(t):
            out.append((1, "", m.group(2)))
            continue
        out.append((0, "Heading1", t) if re.match(r"Secci[oó]n\s+\d+\s*\.?\s*-", t) else (None, "", t))
    return out


def parse(lines):
    sectors, cur, agency, pending = [], None, None, None
    for lvl, style, t in lines:
        if re.match(r"Secci[oó]n\s+([2-9]|\d\d)\s*\.?\s*-", t) and sectors:
            break
        if lvl == 0 and style.startswith("Heading") and not t.startswith("Secci"):
            cur, agency = {"name": t, "agencies": []}, None
            sectors.append(cur)
            continue
        if cur is None:
            continue
        if lvl == 1:
            agency = {"name": t, "total": None}
            cur["agencies"].append(agency)
            continue
        if t.startswith(("Total", "Subtotal")) or pending is not None:
            text = f"{pending} {t}" if pending is not None else t
            m = AMT.search(text)
            if not m:
                pending = text
                continue
            pending = None
            label, amt = text[: m.start()].strip(), int(m.group(1).replace(",", ""))
            if label.startswith("Subtotal") or (label.startswith("Total de ") and cur["name"].split()[-1].lower() in label.lower()):
                cur.setdefault("doc_total", amt)
                continue
            if agency and agency["total"] is None:
                agency["total"] = amt
            elif agency is None and label.startswith("Total"):
                agency = {"name": cur["name"], "total": amt}
                cur["agencies"].append(agency)
    for s in sectors:  # an agency whose total equals the sum of the next ones is a roll-up of them
        ag = s["agencies"]
        for i, a in enumerate(ag):
            acc = 0
            for j in range(i + 1, len(ag)):
                acc += ag[j]["total"] or 0
                if acc == a["total"] and j > i + 1:
                    a["rollup"] = True
                    for c in ag[i + 1: j + 1]:
                        c["parent"] = a["name"]
                    break
                if acc > (a["total"] or 0):
                    break
    return sectors


def stated_total(lines):
    head = " ".join(t for _, _, t in lines[:8])
    m = BIG.search(head)
    fy = re.search(r"30 de junio de (\d{4})", head)
    return (int(m.group(1).replace(",", "")) if m else None), (int(fy.group(1)) if fy else None)


def breakdown(m):
    """Try the signed resolution first, then the enrolled text. Returns (sectors, source_url) or (None, None)."""
    signed = [d for e in m["events"] if re.match(r"Res\.?\s*Conj", e["name"]) for d in e.get("docs", []) if d.lower().endswith(".pdf")]
    enrolled = [d for e in m["events"] if "enrolad" in e["name"].lower() for d in e.get("docs", []) if d.lower().endswith(".docx")]
    for url, kind in [(u, "pdf") for u in signed] + [(u, "docx") for u in enrolled]:
        try:
            p = fetch(url)
            lines = pdf_lines(p) if kind == "pdf" else docx_lines(p)
        except Exception as e:  # network or format problem: skip this source
            print(f"  budget: {m['ref']} {kind} skipped ({e})")
            continue
        if not lines:
            continue
        total, fy = stated_total(lines)
        sectors = parse(lines)
        got = sum(a["total"] or 0 for s in sectors for a in s["agencies"] if not a.get("rollup"))
        if total and got == total:
            return {"sectors": sectors, "total": total, "fy": fy, "source": url,
                    "source_kind": "Resolución Conjunta firmada" if kind == "pdf" else "Texto enrolado aprobado por ambas cámaras"}
        print(f"  budget: {m['ref']} {kind} does not add up ({got:,} vs {total})")
    return None


def final_votes(m):
    out = {}
    for e in m["events"]:
        n = e["name"].lower()
        if e.get("votes") and "votación final" in n:
            out["Cámara" if "cámara" in n else "Senado"] = {"date": e["date"], **e["votes"]}
    return out


def event_date(m, pat):
    return next((e["date"] for e in m["events"] if re.search(pat, e["name"], re.I)), None)


def fy_label(y):
    return f"{y - 1}-{str(y)[2:]}"


def apply(measures, stats):
    years = {}
    for m in measures:
        if m["code"] not in ("RCC", "RCS") or not GENERAL.search(m["title"]):
            continue
        big = [int(x.replace(",", "")) for x in BIG.findall(m["title"])]
        fy = re.search(r"30 de junio de (\d{4})", m["title"])
        row = {"id": m["id"], "ref": m["ref"], "status": m["status"], "status_label": m["status_label"], "filed": m["filed"],
               "title_total": big[0] if big else None, "fy": int(fy.group(1)) if fy else None}
        if m["status"] in DONE:
            bd = breakdown(m)
            row.update({
                "votes": final_votes(m),
                "signed": event_date(m, r"^Res\.?\s*Conj"),
                "rc": next((e["name"] for e in m["events"] if re.match(r"Res\.?\s*Conj", e["name"])), None),
                "line_veto": event_date(m, r"veto de l[ií]nea"),
            })
            if bd:
                row["fy"] = bd["fy"] or row["fy"]
                row["total"] = bd["total"]
                row["source"], row["source_kind"] = bd["source"], bd["source_kind"]
                row["sectors"] = [{
                    "name": s["name"],
                    "total": sum(a["total"] or 0 for a in s["agencies"] if not a.get("rollup")),
                    "agencies": [{"name": a["name"], "total": a["total"], **({"parent": a["parent"]} if a.get("parent") else {})}
                                 for a in s["agencies"] if not a.get("rollup")],
                } for s in s_nonempty(bd["sectors"])]
            else:
                row["total"] = row["title_total"]
        if row["fy"]:
            years.setdefault(row["fy"], {"fy": row["fy"], "label": fy_label(row["fy"]), "approved": None, "other": [], "amendments": []})
            if m["status"] in DONE and not years[row["fy"]]["approved"]:
                years[row["fy"]]["approved"] = row
            else:
                years[row["fy"]]["other"].append({k: row[k] for k in ("id", "ref", "status", "status_label", "filed", "title_total")})

    for m in measures:  # later changes to a year's budget
        a = AMEND.search(m["title"])
        if not a or m["code"] not in ("RCC", "RCS"):
            continue
        fy = int(a.group(1))
        big = [int(x.replace(",", "")) for x in BIG.findall(m["title"])]
        years.setdefault(fy, {"fy": fy, "label": fy_label(fy), "approved": None, "other": [], "amendments": []})
        years[fy]["amendments"].append({
            "id": m["id"], "ref": m["ref"], "status": m["status"], "status_label": m["status_label"], "filed": m["filed"],
            "from": big[0] if len(big) > 1 else None, "to": big[1] if len(big) > 1 else None,
            "line_veto": event_date(m, r"veto de l[ií]nea"), "rc": next((e["name"] for e in m["events"] if re.match(r"Res\.?\s*Conj", e["name"])), None),
        })

    out = sorted(years.values(), key=lambda y: -y["fy"])
    # year-over-year by agency where both years have a breakdown
    with_bd = [y for y in out if y["approved"] and y["approved"].get("sectors")]
    for newer, older in zip(with_bd, with_bd[1:]):
        prev = {norm(a["name"]): a["total"] for s in older["approved"]["sectors"] for a in s["agencies"]}
        for s in newer["approved"]["sectors"]:
            for ag in s["agencies"]:
                if norm(ag["name"]) in prev:
                    ag["prev"] = prev[norm(ag["name"])]
        newer["compare_to"] = older["label"]
    OUT.write_text(json.dumps(out, ensure_ascii=False))
    stats["budget"] = [{"fy": y["fy"], "label": y["label"], "total": (y["approved"] or {}).get("total"),
                        "ref": (y["approved"] or {}).get("ref"), "has_breakdown": bool((y["approved"] or {}).get("sectors"))} for y in out]
    return out


def s_nonempty(sectors):
    return [s for s in sectors if any(a["total"] for a in s["agencies"])]


def norm(s):
    s = s.lower()
    for a, b in zip("áéíóúü", "aeiouu"):
        s = s.replace(a, b)
    return re.sub(r"[^a-z]+", " ", s).strip()


if __name__ == "__main__":
    ms = json.loads((ROOT / "data" / "measures.json").read_text())
    st = {}
    for y in apply(ms, st):
        ap = y["approved"] or {}
        print(y["label"], ap.get("ref"), f"{ap.get('total') or 0:,}", "breakdown" if ap.get("sectors") else "no breakdown",
              "| amendments:", [(a["ref"], a["status"]) for a in y["amendments"]], "| other:", [o["ref"] for o in y["other"]])
