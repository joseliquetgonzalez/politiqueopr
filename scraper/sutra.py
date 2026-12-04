"""
Crawler + parser for SUTRA (Sistema Único de Trámite Legislativo, OSL de Puerto Rico).
https://sutra.oslpr.org

Usage:
  python scraper/sutra.py list            # collect all measure IDs for the current cuatrienio
  python scraper/sutra.py fetch           # download detail pages (cached in data/raw/)
  python scraper/sutra.py parse           # parse cached pages -> data/measures.json
  python scraper/sutra.py all             # list + fetch + parse
  python scraper/sutra.py fetch --refresh-days 14   # re-download measures with activity in last N days

Raw HTML is cached so the source site is only hit once per measure.
"""
import json
import re
import sys
import time
import argparse
import concurrent.futures as cf
from datetime import datetime, timedelta
from pathlib import Path

import requests
from bs4 import BeautifulSoup

BASE = "https://sutra.oslpr.org"
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
IDS_FILE = DATA / "measure_ids.json"
OUT = DATA / "measures.json"

HEADERS = {"User-Agent": "politiqueo-civic-tracker/0.1 (open legislative data project)"}
SESSION = requests.Session()
SESSION.headers.update(HEADERS)


def get(url, tries=4):
    for i in range(tries):
        try:
            r = SESSION.get(url, timeout=60)
            if r.status_code == 200:
                return r.text
            if r.status_code == 404:
                return None
        except requests.RequestException:
            pass
        time.sleep(2 * (i + 1))
    raise RuntimeError(f"failed: {url}")


# ---------------------------------------------------------------- listing
def list_ids(per_page=50):
    first = get(f"{BASE}/medidas?page=1&per_page={per_page}")
    m = re.search(r"de\s+(\d+)\s+records", BeautifulSoup(first, "lxml").get_text(" "))
    total = int(m.group(1))
    pages = (total + per_page - 1) // per_page
    print(f"{total} measures, {pages} pages")
    ids = set(re.findall(r'href="/medidas/(\d+)"', first))

    def page(p):
        return set(re.findall(r'href="/medidas/(\d+)"', get(f"{BASE}/medidas?page={p}&per_page={per_page}")))

    with cf.ThreadPoolExecutor(4) as ex:
        for i, s in enumerate(ex.map(page, range(2, pages + 1)), 2):
            ids |= s
            if i % 20 == 0:
                print(f"  page {i}/{pages}  ids={len(ids)}")
    ids = sorted(ids, key=int)
    DATA.mkdir(exist_ok=True)
    IDS_FILE.write_text(json.dumps(ids))
    print(f"saved {len(ids)} ids")
    return ids


# ---------------------------------------------------------------- fetch
def fetch(refresh_ids=()):
    RAW.mkdir(parents=True, exist_ok=True)
    ids = json.loads(IDS_FILE.read_text())
    todo = [i for i in ids if not (RAW / f"{i}.html").exists() or i in refresh_ids]
    print(f"{len(todo)} to download ({len(ids) - len(todo)} cached)")

    def one(mid):
        html = get(f"{BASE}/medidas/{mid}")
        if html:
            (RAW / f"{mid}.html").write_text(html, encoding="utf-8")
        return mid

    done = 0
    with cf.ThreadPoolExecutor(4) as ex:
        for _ in ex.map(one, todo):
            done += 1
            if done % 100 == 0:
                print(f"  {done}/{len(todo)}")


def recently_active(days):
    """IDs of parsed measures with any event in the last N days or not yet final (to refresh)."""
    if not OUT.exists():
        return set()
    cutoff = (datetime.now() - timedelta(days=days)).date().isoformat()
    out = set()
    for m in json.loads(OUT.read_text()):
        last = m["events"][-1]["date"] if m["events"] else m["filed"]
        if (last or "") >= cutoff or m["status"] not in FINAL_STATUSES:
            out.add(m["id"])
    return out


# ---------------------------------------------------------------- parse
def rsc_payload(html):
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)</script>', html, flags=re.S)
    return "".join(json.loads('"' + c + '"') for c in chunks)


def mdy(s):
    try:
        return datetime.strptime(s.strip(), "%m/%d/%Y").date().isoformat()
    except Exception:
        return None


def clean(s):
    return re.sub(r"\s+", " ", s or "").strip()


PARTIES = {"PNP", "PPD", "PIP", "MVC", "PD", "IND", "Independiente", "PRD"}


def parse_authors(rsc):
    authors = []
    for m in re.finditer(r'autor_id_li_\d+".*?(?=autor_id_li_\d+"|"name":"Documentos|$)', rsc, flags=re.S):
        seg = m.group(0)
        link = re.search(r'/legisladores/M-(\d+)-', seg)
        name = re.search(r'"\$undefined"," ","([^"]+)"', seg)
        role = re.search(r'hover:underline","children":"([^"]+)"', seg)
        desc = re.search(r'text-sm leading-6 text-gray-900","children":"([^"]*)"', seg)
        if not (link and name):
            continue
        d = clean(desc.group(1)) if desc else ""
        party = None
        if "," in d:
            tail = d.rsplit(",", 1)[1].strip()
            party = tail or None
            d = d.rsplit(",", 1)[0].strip()
        authors.append({
            "lid": link.group(1),
            "name": clean(name.group(1)),
            "role": "coauthor" if role and "co" in role.group(1).lower() else "author",
            "position": d,
            "party": party,
        })
    # dedupe preserving order
    seen, out = set(), []
    for a in authors:
        if a["lid"] not in seen:
            seen.add(a["lid"])
            out.append(a)
    return out


SMALL = {"de", "del", "la", "las", "lo", "los", "y", "e", "a", "en", "con", "para", "sobre"}


def norm_committee(c):
    """'Comisión De Lo Jurídico' and 'Comisión de lo Jurídico' -> one name."""
    words = c.split(" ")
    return " ".join(w.lower() if i and w.lower() in SMALL else w for i, w in enumerate(words))


VOTE_RE = re.compile(r"Votos a favor:\s*(\d+).*?Votos en contra:\s*(\d+).*?Votos abstenidos:\s*(\d+).*?Votos ausentes:\s*(\d+)", re.S)


def parse_events(soup, mid):
    events = []
    for li in soup.find_all("li"):
        h = li.find("h2")
        if not h:
            continue
        txt = li.get_text(" | ")
        fecha = re.search(r"Fecha:\s*\|\s*(\d{2}/\d{2}/\d{4})", txt)
        if not fecha:
            continue
        ev = {"name": clean(h.get_text(" ")), "date": mdy(fecha.group(1))}
        flat = clean(li.get_text(" "))
        v = VOTE_RE.search(flat)
        if v:
            ev["votes"] = dict(zip(["yes", "no", "abstain", "absent"], map(int, v.groups())))
        com = [norm_committee(clean(s.get_text())) for s in li.find_all("span")
               if s.find_parent("h2") is None and clean(s.get_text()).startswith("Comisi")]
        if com:
            ev["committees"] = sorted(set(com))
        docs = [a["href"] for a in li.find_all("a", href=True) if "/SutraFiles" in a["href"]]
        if docs:
            ev["docs"] = [BASE + d if d.startswith("/") else d for d in docs]
        events.append(ev)
    return events


CODE_TYPES = {
    "PC": "Proyecto de la Cámara", "PS": "Proyecto del Senado",
    "RCC": "Resolución Conjunta de la Cámara", "RCS": "Resolución Conjunta del Senado",
    "RC": "Resolución de la Cámara", "RS": "Resolución del Senado",
    "RKC": "Resolución Concurrente de la Cámara", "RKS": "Resolución Concurrente del Senado",
    "NM": "Nombramiento",
}


def parse_detail(mid, html):
    soup = BeautifulSoup(html, "lxml")
    text = clean(soup.get_text(" "))
    head = re.search(r"Trámites\s+(.+?)\s+\(([A-Z]+)(\d+)\)", text)
    if not head:
        return None
    type_name, code, num = head.group(1), head.group(2), int(head.group(3))
    cuat = re.search(r"Cuatrienio:\s*(\d{4}-\d{4})", text)
    filed = re.search(r"Fecha de Radicación:\s*(\d{2}/\d{2}/\d{4})", text)
    title = re.search(r"Título:\s*(.+?)\s+Select a tab", text)
    rsc = rsc_payload(html)
    events = parse_events(soup, mid)
    events.sort(key=lambda e: e["date"] or "")
    m = {
        "id": mid,
        "code": code,
        "number": num,
        "ref": f"{code}{num:04d}",
        "type": type_name,
        "chamber": "Cámara" if "Cámara" in type_name else ("Senado" if "Senado" in type_name else None),
        "cuatrienio": cuat.group(1) if cuat else None,
        "filed": mdy(filed.group(1)) if filed else None,
        "title": clean(title.group(1)) if title else "",
        "authors": parse_authors(rsc),
        "events": events,
        "url": f"{BASE}/medidas/{mid}",
    }
    m.update(derive_status(m))
    return m


# ---------------------------------------------------------------- status
FINAL_STATUSES = {"law", "joint_res_approved", "vetoed", "withdrawn", "approved", "confirmed", "rejected", "defeated"}


def reopened(low):
    """True when something after the last defeat reopened the measure (reconsideration, sent back, left pending, approved)."""
    i = max(i for i, n in enumerate(low) if "derrotad" in n)
    return any(re.search(r"reconsider|devuelt|qued[oó] pendiente|aprobad|informe", n) for n in low[i + 1:])


def derive_status(m):
    names = [e["name"] for e in m["events"]]
    low = [n.lower() for n in names]
    code = m["code"]
    committees = sorted({c for e in m["events"] for c in e.get("committees", [])})
    law = next((n for n in names if re.match(r"^Ley\s+\d+-\d{4}", n)), None)
    rcj = next((n for n in names if re.match(r"^Res\.?\s*Conj", n, re.I)), None)
    has = lambda *ks: any(any(k in n for k in ks) for n in low)
    first_vote = lambda body: any("votación final" in n and body in n and "derrot" not in n for n in low)
    passed_c, passed_s = first_vote("cámara"), first_vote("senado")

    last = low[-1] if low else ""
    if law:
        st, label = "law", law
    elif rcj:
        st, label = "joint_res_approved", rcj
    elif has("veto expreso"):
        st, label = "vetoed", "Vetada (veto expreso)"
    elif has("veto de bolsillo"):
        st, label = "vetoed", "Vetada (veto de bolsillo)"
    elif has("retirada por su autor", "nombramiento retirado", "retirado por su autor"):
        st, label = "withdrawn", "Retirada"
    elif code == "NM":
        if has("confirmado"):
            st, label = "confirmed", "Confirmado"
        elif has("rechaz"):
            st, label = "rejected", "Rechazado"
        else:
            st, label = "pending", "Pendiente de confirmación"
    elif has("derrotad") and not reopened(low):
        st, label = "defeated", "Derrotada"
    elif code in ("RC", "RS") and (has("aprobad") or passed_c or passed_s):
        st, label = "approved", "Aprobada"
    elif has("enviado a la gobernadora", "enviado al gobernador", "notificado a la gobernadora", "notificado al gobernador"):
        st, label = "to_governor", "Enviada al Ejecutivo"
    elif passed_c and passed_s:
        st, label = "passed_both", "Aprobada por ambos cuerpos"
    elif passed_c or passed_s:
        st, label = "passed_one", "Aprobada en " + ("Cámara" if passed_c else "Senado")
    elif has("no recomienda aprobación", "proponiendo el rechazo"):
        st, label = "unfavorable", "Informe desfavorable de comisión"
    elif has("informe"):
        st, label = "reported", "Con informe de comisión"
    elif committees:
        st, label = "in_committee", "En comisión"
    else:
        st, label = "filed", "Radicada"
    return {"status": st, "status_label": label, "committees": committees}


def parse_all():
    ids = json.loads(IDS_FILE.read_text())
    out, bad = [], []
    for mid in ids:
        f = RAW / f"{mid}.html"
        if not f.exists():
            continue
        m = parse_detail(mid, f.read_text(encoding="utf-8"))
        (out if m else bad).append(m or mid)
    OUT.write_text(json.dumps(out, ensure_ascii=False))
    print(f"parsed {len(out)} measures, {len(bad)} failed {bad[:10]}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["list", "fetch", "parse", "all"])
    ap.add_argument("--refresh-days", type=int, default=0)
    a = ap.parse_args()
    if a.cmd in ("list", "all"):
        list_ids()
    if a.cmd in ("fetch", "all"):
        fetch(recently_active(a.refresh_days) if a.refresh_days else ())
    if a.cmd in ("parse", "all"):
        parse_all()
