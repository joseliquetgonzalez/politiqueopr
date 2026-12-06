"""
Build the website datasets from data/measures.json.

Everything here is deterministic and derived only from official SUTRA records:
  - topics: keyword rules over the official title + the committee(s) the measure was referred to
  - action: what the measure does, from the title's leading verb ("Para enmendar", "Para crear"...)
  - purpose: the "a los fines de / con el fin de" clause of the official title
  - laws_referenced: "Ley Núm. 1-2011" style references in the title

Outputs (web/data/):
  measures.json      full records (server-side only)
  legislators.json   per-legislator stats
  stats.json         overview aggregates, trends, collaboration network
Outputs (web/public/data/):
  index.json         compact list used by the client-side explorer
"""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "measures.json"
OUT = ROOT / "web" / "data"
PUB = ROOT / "web" / "public" / "data"
SUMMARIES = ROOT / "data" / "summaries.json"  # optional, produced by summarize.py


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", norm(s)).strip("-")


# ------------------------------------------------------------------ topics
# (topic, keywords matched against normalized title, committee keywords)
TOPICS = [
    ("Salud", ["salud", "medic", "hospital", "paciente", "enfermedad", "farmac", "medicaid", "plan vital", "cancer", "diabetes", "mental", "cannabis medicinal", "vacun", "clinic"], ["salud"]),
    ("Educación", ["educacion", "escuela", "estudiante", "maestro", "universidad", "upr", "academic", "docente", "escolar", "beca"], ["educacion"]),
    ("Seguridad y Justicia", ["policia", "delito", "codigo penal", "seguridad publica", "crimen", "arma", "carcel", "confinad", "tribunal", "judicial", "fiscal", "violencia", "penal", "justicia"], ["seguridad publica", "juridico", "de lo juridico"]),
    ("Energía", ["energia", "electric", "luma", "genera", "autoridad de energia", "aee", "solar", "renovable", "placas"], ["energia"]),
    ("Economía y Desarrollo", ["desarrollo economico", "comercio", "pyme", "empresa", "incentivo", "turismo", "inversion", "comerciante", "empleo", "industria", "cooperativ"], ["desarrollo economico", "turismo", "cooperativ"]),
    ("Hacienda y Presupuesto", ["contributiv", "impuesto", "rentas internas", "presupuesto", "hacienda", "ivu", "arbitrio", "fondos", "asignar", "reasignar", "deuda", "finanzas", "municipal de recaudaciones", "crim "], ["hacienda", "presupuesto", "finanzas"]),
    ("Trabajo y Retiro", ["trabajador", "empleado", "laboral", "salario", "retiro", "pension", "sindic", "servidor public", "licencia", "jornada"], ["trabajo", "laborales"]),
    ("Vivienda y Bienestar Social", ["vivienda", "familia", "nino", "menor", "envejecient", "adulto mayor", "tercera edad", "pobreza", "bienestar", "deambulan", "diversidad funcional", "impedimento", "mujer"], ["vivienda", "bienestar", "familia"]),
    ("Infraestructura y Transporte", ["carretera", "transport", "dtop", "puente", "vehicul", "transito", "autopista", "infraestructura", "acueducto", "aaa", "agua potable", "telecomunic", "internet", "vial"], ["transportacion", "infraestructura"]),
    ("Ambiente y Recursos Naturales", ["ambiente", "ambiental", "recursos naturales", "reciclaje", "costa", "playa", "bosque", "clima", "residuos", "contaminacion", "animal", "mascota"], ["recursos naturales", "ambiente"]),
    ("Agricultura", ["agricult", "agricola", "agro", "pesca", "ganad", "café", "cafe", "alimentaria"], ["agricultura"]),
    ("Gobierno y Administración", ["agencia", "reorganiz", "gobierno", "administracion public", "nombramiento", "junta", "oficina del", "transparencia", "etica", "reglamento", "permisos"], ["gobierno", "reforma", "etica"]),
    ("Municipios", ["municipio", "municipal", "alcalde", "codigo municipal"], ["municipal", "asuntos municipales"]),
    ("Elecciones y Status", ["elector", "eleccion", "voto", "status", "estatus", "plebiscito", "codigo electoral"], ["electoral", "status"]),
    ("Cultura, Deporte y Juventud", ["cultura", "deporte", "atleta", "juventud", "recreacion", "arte", "musica", "patrimonio", "historic"], ["cultura", "deporte", "juventud", "recreacion"]),
    ("Veteranos", ["veterano"], ["veterano"]),
    ("Consumidor", ["consumidor", "daco", "precio", "seguro", "aseguradora"], ["consumidor"]),
    ("Desastres y Emergencias", ["huracan", "emergencia", "desastre", "fema", "terremoto", "sismo", "manejo de emergencias"], []),
]

ACTIONS = [
    ("Felicitación / Reconocimiento", r"^para (expresar|extender|felicitar|reconocer|rendir|conmemorar)|felicitaci|reconocimiento|homenaje|condolenc"),
    ("Investigación", r"^para (ordenar|realizar|investigar).*?(investigaci|estudio)|^para ordenar a la comisi"),
    ("Asignación de fondos", r"^para (asignar|reasignar|autorizar .*?fondos)|asignar .{0,40}(la cantidad|fondos)"),
    ("Derogación", r"^para derogar"),
    ("Expresión de respaldo / solicitud", r"^para (expresar|solicitar|exhortar|urgir|peticionar)"),
    ("Enmienda a ley", r"^para enmendar|^para añadir|^para anadir|^para insertar|^para adicionar|^para sustituir"),
    ("Ley nueva", r"^para (crear|establecer|adoptar|promulgar|disponer|implementar|incentivar|eximir|prohibir|regular|requerir)"),
    ("Designación / Nombre", r"^para (designar|denominar|nombrar)"),
    ("Orden / Mandato", r"^para (ordenar|ordena|requerir|autorizar|declarar)"),
]

LAW_RE = re.compile(r"Ley\s+(?:N[úu]m\.?\s*)?(\d{1,4})\s*-\s*(\d{4})", re.I)
PURPOSE_RE = re.compile(r"(?:a los fines de|con el fin de|con el propósito de|con el proposito de)\s+(.+?)(?:;\s*y para otros fines|\.\s*$|$)", re.I | re.S)


def classify_topics(m):
    t = norm(m["title"])
    coms = norm(" ".join(m.get("committees", [])))
    scores = Counter()
    for name, kws, ckws in TOPICS:
        for k in kws:
            if k in t:
                scores[name] += 1
        for k in ckws:
            if k in coms:
                scores[name] += 2
    return [n for n, _ in scores.most_common(3)] or ["Otros"]


def classify_action(m):
    if m["code"] == "NM":
        return "Nombramiento"
    t = re.sub(r'^[\s"“”\'«]+', "", norm(m["title"]))
    for name, rx in ACTIONS:
        if re.search(rx, t):
            return name
    return "Otro"


def purpose(m):
    p = PURPOSE_RE.search(m["title"])
    if not p:
        return None
    s = p.group(1).strip().rstrip(";,. ")
    return s[0].upper() + s[1:] if s else None


PASSED = {"law", "joint_res_approved", "approved", "confirmed"}


def first_date(m, pred):
    return next((e["date"] for e in m["events"] if pred(e["name"].lower())), None)


def days_between(a, b):
    from datetime import date
    if not a or not b:
        return None
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


TODAY = __import__("datetime").date.today().isoformat()


def main():
    measures = json.loads(SRC.read_text())
    summaries = json.loads(SUMMARIES.read_text()) if SUMMARIES.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    PUB.mkdir(parents=True, exist_ok=True)

    # Some pages omit an author's party/district; resolve each legislator's most common values.
    canon = defaultdict(lambda: {"party": Counter(), "position": Counter(), "name": Counter()})
    for m in measures:
        for a in m["authors"]:
            if a["party"]:
                canon[a["lid"]]["party"][a["party"]] += 1
            if a["position"]:
                canon[a["lid"]]["position"][a["position"]] += 1
            canon[a["lid"]]["name"][a["name"]] += 1
    top = lambda c: c.most_common(1)[0][0] if c else None
    for m in measures:
        for a in m["authors"]:
            c = canon[a["lid"]]
            a["party"] = top(c["party"]) or "Sin partido"
            a["position"] = top(c["position"]) or ""
            a["name"] = re.sub(r"[\s\-–]+$", "", top(c["name"]))
            a["group"] = a["name"].lower().startswith("miembros")
            if a["group"]:
                body = "Senado" if a["position"].lower().startswith("senador") else "Cámara"
                a["name"] = f"Delegación {a['party']} ({body})"

    from sutra import derive_status
    for m in measures:
        m.update(derive_status(m))  # re-derive so status-rule fixes apply without re-parsing every page
        m["final_report"] = any("informe final" in e["name"].lower() for e in m["events"])
        m["topics"] = classify_topics(m)
        m["action"] = classify_action(m)
        m["purpose"] = purpose(m)
        m["laws_referenced"] = sorted({f"{a}-{b}" for a, b in LAW_RE.findall(m["title"])})
        past = [e for e in m["events"] if (e["date"] or "") <= TODAY]
        m["last_action"] = past[-1] if past else None
        for e in m["events"]:
            if (e["date"] or "") > TODAY:
                e["future"] = True
        law_date = first_date(m, lambda n: re.match(r"^(ley \d|res\.? ?conj)", n))
        m["days_to_law"] = days_between(m["filed"], law_date)
        if m["id"] in summaries:
            m["summary"] = summaries[m["id"]]

    # ------------------------------------------------ legislators
    leg = {}
    for m in measures:
        for a in m["authors"]:
            L = leg.setdefault(a["lid"], {
                "lid": a["lid"], "name": a["name"], "party": a["party"], "position": a["position"],
                "slug": slug(a["name"]) + "-" + a["lid"], "group": a["group"],
                "chamber": "Senado" if a["position"].lower().startswith("senador") else ("Cámara" if a["position"] else m["chamber"]),
                "authored": 0, "coauthored": 0, "passed": 0, "laws": 0, "by_status": Counter(),
                "by_code": Counter(), "topics": Counter(), "actions": Counter(), "collab": Counter(),
                "by_month": Counter(), "measures": [],
            })
            L["authored" if a["role"] == "author" else "coauthored"] += 1
            L["by_status"][m["status"]] += 1
            L["by_code"][m["code"]] += 1
            L["actions"][m["action"]] += 1
            for t in m["topics"][:1]:
                L["topics"][t] += 1
            if m["status"] in PASSED:
                L["passed"] += 1
            if m["status"] == "law":
                L["laws"] += 1
            if m["filed"]:
                L["by_month"][m["filed"][:7]] += 1
            L["measures"].append(m["id"])
            for b in m["authors"]:
                if b["lid"] != a["lid"] and not b["group"] and not a["group"]:
                    L["collab"][b["lid"]] += 1

    total_cross = 0
    for L in leg.values():
        total = L["authored"] + L["coauthored"]
        L["total"] = total
        L["pass_rate"] = round(L["passed"] / total, 4) if total else 0
        L["cross_party"] = sum(c for o, c in L["collab"].items() if leg[o]["party"] != L["party"])
        L["collaborators"] = [{"lid": o, "count": c} for o, c in L["collab"].most_common(15)]
        L["n_collaborators"] = len(L["collab"])
        L["collab_total"] = sum(L["collab"].values())
        for k in ("by_status", "by_code", "topics", "actions", "by_month"):
            L[k] = dict(L[k].most_common()) if k != "by_month" else dict(sorted(L[k].items()))
        del L["collab"]
        total_cross += L["cross_party"]

    # ------------------------------------------------ collaboration network
    edges = Counter()
    for m in measures:
        ids = sorted({a["lid"] for a in m["authors"] if not a["group"]})
        for x, y in combinations(ids, 2):
            edges[(x, y)] += 1
    edge_list = [{"a": a, "b": b, "w": w, "cross": leg[a]["party"] != leg[b]["party"]} for (a, b), w in edges.items()]

    party_pairs = Counter()
    for e in edge_list:
        pa, pb = sorted([leg[e["a"]]["party"] or "?", leg[e["b"]]["party"] or "?"])
        party_pairs[f"{pa}|{pb}"] += e["w"]

    # ------------------------------------------------ overview / trends
    status_counts = Counter(m["status"] for m in measures)
    code_counts = Counter(m["code"] for m in measures)
    action_counts = Counter(m["action"] for m in measures)
    by_month = defaultdict(Counter)
    topic_month = defaultdict(Counter)
    for m in measures:
        if not m["filed"]:
            continue
        mo = m["filed"][:7]
        by_month[mo]["filed"] += 1
        if m["code"] != "NM":
            topic_month[mo][m["topics"][0]] += 1
    for m in measures:
        for e in m["events"]:
            if re.match(r"^ley \d", e["name"].lower()) and e["date"]:
                by_month[e["date"][:7]]["laws"] += 1

    substantive = [m for m in measures if m["code"] in ("PC", "PS", "RCC", "RCS")]
    topic_stats = defaultdict(lambda: Counter())
    for m in substantive:
        t = m["topics"][0]
        topic_stats[t]["filed"] += 1
        if m["status"] in PASSED:
            topic_stats[t]["passed"] += 1
        if m["status"] == "law":
            topic_stats[t]["laws"] += 1

    law_refs = Counter(l for m in measures for l in m["laws_referenced"])
    committees = Counter(c for m in measures for c in m["committees"])
    dtl = sorted(m["days_to_law"] for m in measures if m["status"] == "law" and m["days_to_law"] is not None)

    latest = sorted(measures, key=lambda m: (m["last_action"] or {}).get("date") or "", reverse=True)

    stats = {
        "updated": __import__("datetime").datetime.fromtimestamp(SRC.stat().st_mtime).date().isoformat(),
        "generated_from": "SUTRA — Oficina de Servicios Legislativos (sutra.oslpr.org)",
        "cuatrienio": Counter(m["cuatrienio"] for m in measures).most_common(1)[0][0],
        "total": len(measures),
        "status": dict(status_counts),
        "codes": dict(code_counts),
        "actions": dict(action_counts.most_common()),
        "by_month": {k: dict(v) for k, v in sorted(by_month.items())},
        "topic_month": {k: dict(v) for k, v in sorted(topic_month.items())},
        "topics": {t: dict(c) for t, c in sorted(topic_stats.items(), key=lambda x: -x[1]["filed"])},
        "laws_referenced": law_refs.most_common(25),
        "committees": committees.most_common(30),
        "median_days_to_law": dtl[len(dtl) // 2] if dtl else None,
        "n_laws": status_counts["law"],
        "party_pairs": dict(party_pairs.most_common()),
        "edges": sorted(edge_list, key=lambda e: -e["w"]),  # all pairs: a top-N cut hides legislators with few measures
        "recent_laws": [m["id"] for m in sorted((m for m in measures if m["status"] == "law"), key=lambda m: m["last_action"]["date"], reverse=True)[:12]],
        "recent_activity": [m["id"] for m in latest[:25]],
        "parties": dict(Counter(L["party"] or "?" for L in leg.values() if not L["group"])),
    }

    import build_votes
    build_votes.apply(measures, leg, stats)
    import enrich
    names = enrich.apply(measures, leg, stats)["municipio_names"]
    import budget
    budget.apply(measures, stats)
    import committees
    committees.apply(measures, stats)
    import terms
    terms.apply(measures, stats)
    import contracts_build
    contracts_build.apply(stats)
    import export
    export.apply(measures, list(leg.values()), stats)
    import feeds
    feeds.apply(measures, list(leg.values()), stats)
    mu_idx = {n: i for i, n in enumerate(names)}

    index = [{
        "id": m["id"], "ref": m["ref"], "code": m["code"], "t": m["title"] if len(m["title"]) <= 280 else m["title"][:277].rsplit(" ", 1)[0] + "…", "f": m["filed"],
        "s": m["status"], "sl": m["status_label"], "tp": m["topics"], "ac": m["action"],
        "au": [a["lid"] for a in m["authors"] if a["role"] == "author"],
        "co": [a["lid"] for a in m["authors"] if a["role"] == "coauthor"],
        "la": (m["last_action"] or {}).get("date"),
        **({"lw": m["laws_referenced"]} if m["laws_referenced"] else {}),
        **({"mu": [mu_idx[x] for x in m["municipios"]]} if m["municipios"] else {}),
        **({"hl": sorted({k for h in m["highlights"] for k in h["ks"]})} if m["highlights"] else {}),
    } for m in measures]
    leg_index = {L["lid"]: {"n": L["name"], "p": L["party"], "s": L["slug"]} for L in leg.values()}

    # words of long titles beyond the truncated "t", loaded by the explorer only when someone searches
    extra = {}
    for m in measures:
        if len(m["title"]) > 280:
            seen = set(re.findall(r"[a-z0-9][a-z0-9.\-]+", norm(m["title"][:277])))
            words = [w for w in dict.fromkeys(re.findall(r"[a-z0-9][a-z0-9.\-]+", norm(m["title"]))) if len(w) >= 3 and w not in seen]
            if words:
                extra[m["id"]] = " ".join(words)
    (PUB / "search.json").write_text(json.dumps(extra, ensure_ascii=False, separators=(",", ":")))

    (OUT / "measures.json").write_text(json.dumps(measures, ensure_ascii=False))
    (OUT / "legislators.json").write_text(json.dumps(sorted(leg.values(), key=lambda L: -L["total"]), ensure_ascii=False))
    (OUT / "stats.json").write_text(json.dumps(stats, ensure_ascii=False))
    (PUB / "index.json").write_text(json.dumps({"m": index, "l": leg_index, "mun": names,
                                              "lawn": {k: n for k, n in ((L["key"], L["name"]) for L in json.loads((OUT / "laws.json").read_text())) if n}}, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(measures)} measures, {len(leg)} legislators, {len(edge_list)} collaboration pairs")
    print("status:", dict(status_counts))
    print("actions:", dict(action_counts.most_common()))
    print("topics:", {t: c["filed"] for t, c in stats["topics"].items()})


if __name__ == "__main__":
    main()
