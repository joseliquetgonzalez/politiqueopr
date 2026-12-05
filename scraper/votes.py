"""
Individual roll-call votes from SUTRA vote sheets (PDF).

SUTRA publishes only vote totals as data; the per-legislator roll call lives in a scanned PDF
attached to each final-vote event. This script:

  1. downloads every vote PDF (cached in data/votes_pdf/)
  2. reads the PDF's text layer, column by column; if that fails validation, re-OCRs the scan with tesseract
  3. matches each (noisy) name against the chamber roster
  4. VALIDATES the result against the official totals SUTRA records for that event

A sheet is accepted only if the per-legislator votes add up exactly to the official totals.
If some "A Favor" marks were lost by OCR but every En Contra / Abstención / Ausente was read and the
counts match exactly, the remaining members are A Favor by arithmetic: those sheets are marked "deduced".
Sheets that cannot be validated are kept as failures and never shown as individual votes.

Usage:  python scraper/votes.py [--limit N]
Output: data/votes.json
"""
import argparse
from functools import partial
import concurrent.futures as cf
import difflib
import json
import re
import subprocess
import tempfile
import time
import unicodedata
import urllib.parse
from collections import Counter
from pathlib import Path

import pdfplumber
import requests

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
PDF_DIR = DATA / "votes_pdf"
OUT = DATA / "votes.json"
# Results already extracted elsewhere (committed), so a run with an empty cache does not redo ~4,000 OCRs.
SEED = ROOT / "scraper" / "seed" / "votes.json"
HEADERS = {"User-Agent": "politiqueo-civic-tracker/0.1 (open legislative data project)"}

VOTE_PATTERNS = [
    ("yes", r"A\s*[FE][a-z0-9]{2,4}[rn]?"),
    ("no", r"En\s*[CG][a-z0-9]{3,5}"),
    ("absent", r"A[uv][a-z0-9]{2,4}te"),
    ("abstain", r"Abst\S{3,9}"),
    ("yes", r"Confirmad[oa].*"),
    ("absent", r"Excusad[oa]"),
]
VOTE_RE = re.compile(r"\s(" + "|".join(p for _, p in VOTE_PATTERNS) + r")\s*$", re.I)
HEADER_RE = re.compile(r"^(R[a-z]{2,4}s[a-z]*nt[a-z]*|Senador[a-z]*|S[eé]nador|Voto)$", re.I)


def classify(token):
    for k, p in VOTE_PATTERNS:
        if re.fullmatch(p, token.strip(), re.I):
            return k
    return None


# ------------------------------------------------------------------ names
OCR_FIX = str.maketrans({"0": "o", "6": "o", "5": "s", "2": "z", "1": "l", "3": "e", "8": "b", "|": "l", "€": "e", "$": "s"})


def nkey(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").translate(OCR_FIX)
    return re.sub(r"[^a-z]", "", s)


def roster_keys(name):
    """'José F. Aponte Hernández' -> keys for 'Aponte Hernández, José F.' style sheets."""
    parts = [p for p in name.replace(",", " ").split() if p]
    keys = set()
    for i in range(1, len(parts)):
        first, last = parts[:i], parts[i:]
        keys.add(nkey("".join(last)))  # surnames
    return keys


class Roster:
    def __init__(self, legislators):
        self.by_chamber = {"Cámara": [], "Senado": []}
        for L in legislators:
            if L.get("group"):
                continue
            self.by_chamber[L["chamber"]].append(L)

    def match(self, chamber, raw_names):
        """Assign each raw sheet name to a unique legislator (best global similarity first)."""
        people = self.by_chamber[chamber]
        cands = []
        for i, raw in enumerate(raw_names):
            sur = nkey(raw.split(",")[0]) if "," in raw else nkey(raw)
            full = nkey(raw)
            for L in people:
                best = 0
                for k in roster_keys(L["name"]):
                    best = max(best, difflib.SequenceMatcher(None, sur, k).ratio())
                fullsim = difflib.SequenceMatcher(None, full, nkey("".join(L["name"].split()[::-1]))).ratio()
                cands.append((best * 0.8 + fullsim * 0.2, i, L["lid"]))
        cands.sort(reverse=True)
        out, used_i, used_l = {}, set(), set()
        for score, i, lid in cands:
            if score < 0.72 or i in used_i or lid in used_l:
                continue
            out[i] = lid
            used_i.add(i)
            used_l.add(lid)
        return out


# ------------------------------------------------------------------ extraction
def column_lines_from_words(words, width):
    """Split words into columns (at the 2nd 'Representante' header if present) -> list of columns of lines."""
    # header row: two 'Representante' words (or two 'Voto') on the same line
    split = None
    hw = [w for w in words if re.match(r"^(R[a-z]{2,5}s[a-z]*nt[a-z]*|Voto)$", w["text"], re.I)]
    for w in hw:
        same = sorted(x["x0"] for x in hw if abs(x["top"] - w["top"]) < 4 and x["text"][0].lower() == w["text"][0].lower())
        if len(same) >= 2 and same[1] - same[0] > width * 0.3:
            split = same[1] - 5 if w["text"][0] in "Rr" else None
            if split:
                break
    if split is None:  # fallback: rows that contain two 'Surname, Name' entries -> split at page middle
        pass
    cols = [[], []] if split else [[]]
    for w in words:
        cols[1 if split and w["x0"] >= split else 0].append(w)
    out = []
    for col in cols:
        rows, cur, cur_top = [], [], None
        for w in sorted(col, key=lambda w: w["top"]):
            if cur and w["top"] - cur_top > 4:
                rows.append(cur)
                cur = []
            if not cur:
                cur_top = w["top"]
            cur.append(w)
        if cur:
            rows.append(cur)
        out.append([" ".join(x["text"] for x in sorted(r, key=lambda x: x["x0"])) for r in rows])
    return out


def text_layer_lines(path):
    with pdfplumber.open(path) as pdf:
        lines = []
        for page in pdf.pages:
            words = page.extract_words(keep_blank_chars=False, use_text_flow=False)
            lines += column_lines_from_words(words, page.width)
    return lines


def ocr_lines(path):
    """Render each page at 300 dpi, OCR each column half separately with tesseract."""
    import pypdfium2 as pdfium

    lines = []
    pdf = pdfium.PdfDocument(str(path))
    with tempfile.TemporaryDirectory() as tmp:
        for pi in range(len(pdf)):
            img = pdf[pi].render(scale=300 / 72).to_pil().convert("L")
            W, H = img.size
            # find columns via a first OCR pass of the full page (tsv with positions)
            full = Path(tmp) / f"p{pi}.png"
            img.save(full)
            tsv = subprocess.run(["tesseract", str(full), "-", "--psm", "6", "tsv"], capture_output=True, text=True).stdout
            words = []
            for row in tsv.splitlines()[1:]:
                c = row.split("\t")
                if len(c) == 12 and c[11].strip():
                    words.append({"text": c[11], "x0": int(c[6]) * 72 / 300, "top": (int(c[7]) + int(c[9]) / 2) * 72 / 300})
            lines += column_lines_from_words(words, W * 72 / 300)
    return lines


def parse_lines(columns):
    """Return [(raw_name, vote|None)] for lines that look like roster rows, column by column."""
    rows = []
    for lines in columns:
        started = False
        for ln in lines:
            ln = ln.strip()
            if not started:
                if re.match(r"^\W*(R[a-z]{2,5}s[a-z]*nt[a-z]*|S[eé€][nh]ador[a-z]*)(\s+V[o0]t[o0])?\W*$", ln, re.I):
                    started = True
                continue
            if re.search(r"Certific|P[aá]gina|Secretari|Generad", ln, re.I):
                break
            if "," not in ln and "." not in ln:
                continue
            m = VOTE_RE.search(" " + ln)
            if m:
                name, vote = ln[: m.start(1) - 1].strip(" .,"), classify(m.group(1))
            else:
                name, vote = ln.strip(" .,"), None
            if len(nkey(name)) >= 6:
                rows.append((name, vote))
    return rows


def validate(rows, matched, official):
    """Exact match against official totals; optionally deduce missing marks as 'yes'."""
    votes = {}
    for i, (_, v) in enumerate(rows):
        if i in matched:
            votes[matched[i]] = v
    c = Counter(votes.values())
    exp = {"yes": official["yes"], "no": official["no"], "abstain": official["abstain"], "absent": official["absent"]}
    total = sum(exp.values())
    # rows we could not tie to a member are only tolerated if they carry no vote (signature/footer residue)
    if any(v is not None for i, (_, v) in enumerate(rows) if i not in matched):
        return None, None
    if len(votes) != total:
        return None, None
    if all(c.get(k, 0) == v for k, v in exp.items()) and c.get(None, 0) == 0:
        return votes, "read"
    if all(c.get(k, 0) == exp[k] for k in ("no", "abstain", "absent")) and c.get("yes", 0) + c.get(None, 0) == exp["yes"]:
        return {k: (v or "yes") for k, v in votes.items()}, "deduced"
    return None, None


# ------------------------------------------------------------------ pipeline
def pdf_path(mid, url):
    name = re.sub(r"[^A-Za-z0-9._-]", "_", urllib.parse.unquote(url.rsplit("/", 1)[-1]))
    return PDF_DIR / f"{mid}__{name}"


def download(job):
    p = pdf_path(job["mid"], job["url"])
    if p.exists() and p.stat().st_size > 0:
        return p
    r = requests.get(urllib.parse.quote(job["url"], safe=":/"), headers=HEADERS, timeout=90)
    if r.status_code == 200 and r.content[:4] == b"%PDF":
        p.write_bytes(r.content)
        return p
    return None


def chamber_of(event_name, columns):
    head = " ".join(columns[0][:5]).lower() if columns and columns[0] else ""
    if "senado de puerto rico" in head:
        return "Senado"
    if "mara de representantes" in head or "representante" in head:
        return "Cámara"
    n = event_name.lower()
    if "senado" in n:
        return "Senado"
    if "cámara" in n:
        return "Cámara"
    return None


def process(job, roster):
    path = download(job)
    if not path:
        return {**job, "status": "download_failed"}
    attempts = []
    try:
        attempts.append(("text", text_layer_lines(path)))
    except Exception:
        pass
    last = {}
    for method, lines in attempts + [("ocr", None)]:
        if lines is None:
            try:
                lines = ocr_lines(path)
            except Exception as e:
                return {**job, "status": f"ocr_error: {e}"}
        ch = job["chamber"] or chamber_of(job["event"], lines)
        if not ch:
            last[method] = "no chamber"
            continue
        rows = parse_lines(lines)
        matched = roster.match(ch, [r[0] for r in rows])
        votes, how = validate(rows, matched, job["official"])
        if votes:
            voice = sum(bool(re.search(r"Confirmad|regla\s*4", ln, re.I)) for col in lines for ln in col) >= 3
            return {**job, "chamber": ch, "status": "ok", "method": f"{method}-{how}", "voice": voice, "votes": votes}
        last[method] = {"rows": len(rows), "matched": len(matched), "counts": {str(k): n for k, n in Counter(v for _, v in rows).items()}}
    return {**job, "status": "unvalidated", "debug": last}


def jobs_from_measures():
    ms = json.loads((DATA / "measures.json").read_text())
    jobs = []
    for m in ms:
        for i, e in enumerate(m["events"]):
            if not e.get("votes"):
                continue
            n = e["name"].lower()
            ch = "Senado" if "senado" in n else ("Cámara" if "cámara" in n else None)
            if "concurre" in n:  # concurrence happens in the chamber of origin
                ch = m["chamber"]
            for d in e.get("docs", [])[:1]:
                jobs.append({"mid": m["id"], "ref": m["ref"], "ev": i, "event": e["name"], "date": e["date"],
                             "chamber": ch, "official": e["votes"], "url": d})
    return jobs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--only", help="regex on measure ref: reprocess only these (e.g. '^NM')")
    ap.add_argument("--retry", action="store_true", help="only reprocess previously failed sheets")
    ap.add_argument("--max-minutes", type=float, default=0, help="stop early (keeping progress) after this many minutes")
    a = ap.parse_args()
    PDF_DIR.mkdir(parents=True, exist_ok=True)
    legislators = json.loads((ROOT / "web" / "data" / "legislators.json").read_text())
    roster = Roster(legislators)
    jobs = jobs_from_measures()
    prev = {}
    if SEED.exists():
        prev = {(r["mid"], r["url"]): r for r in json.loads(SEED.read_text())}
    if OUT.exists():
        prev.update({(r["mid"], r["url"]): r for r in json.loads(OUT.read_text())})
    if a.only:
        prev = {k: v for k, v in prev.items() if not re.search(a.only, v["ref"])}
    # new sheets, plus failed downloads; previously unvalidated sheets only with --retry
    redo = {"download_failed"} | ({"unvalidated"} if a.retry else set())
    todo = [j for j in jobs if (j["mid"], j["url"]) not in prev or prev[(j["mid"], j["url"])]["status"] in redo]
    if a.limit:
        todo = todo[: a.limit]
    print(f"{len(jobs)} vote sheets; processing {len(todo)}")
    results = dict(prev)
    done = 0
    t0 = time.monotonic()
    with cf.ProcessPoolExecutor(4) as ex:
        for r in ex.map(partial(process, roster=roster), todo, chunksize=4):
            if a.max_minutes and time.monotonic() - t0 > a.max_minutes * 60:
                print(f"  time budget reached after {done}/{len(todo)}; the rest continue next run")
                ex.shutdown(wait=False, cancel_futures=True)
                break
            results[(r["mid"], r["url"])] = r
            done += 1
            if done % 100 == 0:
                print(f"  {done}/{len(todo)}  ok={sum(1 for x in results.values() if x['status'] == 'ok')}")
                OUT.write_text(json.dumps(list(results.values()), ensure_ascii=False))
    current = {(j["mid"], j["url"]): j for j in jobs}
    results = {k: {**r, "ev": current[k]["ev"], "event": current[k]["event"], "date": current[k]["date"], "official": current[k]["official"]}
               for k, r in results.items() if k in current}
    OUT.write_text(json.dumps(list(results.values()), ensure_ascii=False))
    st = Counter(r["status"] if r["status"] != "ok" else r["method"] for r in results.values())
    print(dict(st))


if __name__ == "__main__":
    main()
