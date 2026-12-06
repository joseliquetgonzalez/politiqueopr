"""Atom feeds: follow a legislator, municipio or topic without an account.

Each entry is one action on a measure (filed, reported, voted, signed...), newest first. Written to web/public/feeds/.
"""
import json
import os
import re
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape

import enrich

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "public" / "feeds"
SITE = os.environ.get("SITE_URL", "https://politiqueo.pages.dev").rstrip("/")
N = 40
# minor bookkeeping steps are left out so a feed stays readable
SKIP = re.compile(r"^(Aparece en Primera Lectura|Remitido a|En el Calendario|Entirillado|Reunión Ejecutiva|Se dispone que sea enrolado|"
                  r"Firmado por el Presidente|Texto de Aprobación Final|Referido a Comisión\(es\) adicional)", re.I)


def slug(s):
    s = s.lower()
    for a, b in zip("áéíóúüñ", "aeiouun"):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def entries(ms, today):
    out = []
    for m in ms:
        for i, e in enumerate(m["events"]):
            if not e.get("date") or e["date"] > today or SKIP.search(e["name"]):
                continue
            out.append((e["date"], i, m, e))
    out.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return out[:N]


def feed(path, title, page, ms, today):
    es = entries(ms, today)
    upd = (es[0][0] if es else today) + "T00:00:00Z"
    items = []
    for d, i, m, e in es:
        t = m["title"] if len(m["title"]) < 400 else m["title"][:397] + "…"
        items.append(
            f"<entry><id>{SITE}/medidas/{m['id']}#{i}</id><title>{escape(m['ref'])}: {escape(e['name'])}</title>"
            f"<link href=\"{SITE}/medidas/{m['id']}\"/><updated>{d}T00:00:00Z</updated>"
            f"<summary>{escape(t)}</summary></entry>")
    xml = ('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">'
           f"<id>{SITE}/feeds/{path}</id><title>{escape(title)} · Politiqueo</title>"
           f"<link rel=\"self\" href=\"{SITE}/feeds/{path}\"/><link href=\"{SITE}{page}\"/><updated>{upd}</updated>"
           f"<author><name>Politiqueo</name></author>{''.join(items)}</feed>\n")
    p = OUT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(xml, encoding="utf-8")


def apply(measures, leg, stats):
    today = str(date.today())
    n = 0
    feed("actividad.xml", "Toda la actividad legislativa", "/medidas", measures, today); n += 1
    feed("leyes.xml", "Nuevas leyes", "/medidas?status=law", [m for m in measures if m["status"] == "law"], today); n += 1

    by_leg = {}
    for m in measures:
        for a in m["authors"]:
            by_leg.setdefault(a["lid"], []).append(m)
    for l in leg:
        if not l.get("group"):
            feed(f"legisladores/{l['slug']}.xml", l["name"], f"/legisladores/{l['slug']}", by_leg.get(l["lid"], []), today); n += 1

    by_mun = {}
    for m in measures:
        for x in m["municipios"]:
            by_mun.setdefault(x, []).append(m)
    for name, ms in by_mun.items():
        feed(f"municipios/{enrich.slug(name)}.xml", name, f"/municipios/{enrich.slug(name)}", ms, today); n += 1

    by_topic = {}
    for m in measures:
        for t in m["topics"]:
            by_topic.setdefault(t, []).append(m)
    for t, ms in by_topic.items():
        feed(f"temas/{slug(t)}.xml", f"Tema: {t}", "/temas", ms, today); n += 1

    stats["feeds"] = {"n": n, "topics": sorted(by_topic), "site": SITE}
    return n
