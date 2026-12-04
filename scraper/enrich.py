"""
Big-picture analysis layered on top of the SUTRA records. Deterministic, no AI; every number can be traced back
to the official title, the official vote totals, or the cited public sources.

  laws         which existing laws each measure cites ("Ley 60-2019", "Ley Núm. 54 de 15 de agosto de 1989"),
               the law's official short name (from "conocida como «…»" in the titles), and a catalog of the most
               targeted laws
  municipios   explicit mentions of the 78 municipios in the official title
  districts    each district legislator's municipios (official 2022 redistricting) and how much of what they
               file names their own district
  amounts      dollar amounts written in the title
  similar      closest measures by title wording (TF-IDF cosine similarity)
  highlights   facts that make a measure unusual, each stated against the typical case

Outputs: fields on each measure and legislator, stats["geo"/"laws_top"/"highlights"], web/data/laws.json,
web/data/municipios.json
"""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATIC = Path(__file__).resolve().parent / "static"
OUT = ROOT / "web" / "data"
PASSED = {"law", "joint_res_approved", "approved", "confirmed"}
BILLS = {"PC", "PS", "RCC", "RCS"}


def deaccent(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", deaccent(s).lower()).strip("-")


def only(x):
    """'solo el 7%' / 'menos del 1%'"""
    return f"solo el {100 * x:.0f}%" if x >= 0.01 else "menos del 1%"


MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


def fdate(d):
    if not d:
        return "fecha no registrada"
    y, mo, da = d.split("-")
    return f"{int(da)} {MESES[int(mo) - 1]} {y}"


# ------------------------------------------------------------------ laws
NUM = r"(?:N[úu]m(?:ero|\.)?\s*|No\.\s*)?"
NEW_LAW = re.compile(rf"(?:Ley(?:es)?|,)\s+{NUM}(\d{{1,4}})\s*-\s*((?:19|20)\d\d)\b", re.I)          # Ley 60-2019, Leyes 1-2011
OLD_LAW = re.compile(rf"Ley\s+{NUM}(\d{{1,4}})\s*,?\s+del?\s+\d{{1,2}}\s+del?\s+[a-záéíóú]+\s+del?\s+(\d{{4}})", re.I)  # Ley Núm. 54 de(l) 15 de agosto de 1989
YEAR_LAW = re.compile(rf"Ley\s+{NUM}(\d{{1,4}})\s+de\s+((?:19|20)\d\d)\b", re.I)                    # Ley 3 de 2018
# "conocida como «…»" right after the citation, without reaching past another citation
KNOWN_AS = re.compile(r"^(?:(?!Ley\s+(?:N[úu]m\.?\s*)?\d|Leyes\s|Resoluci|Plan de Reorg)[^;]){0,90}?(?:conocid[ao]s?|denominad[ao]s?)\s+como\s+(?:la\s+|el\s+)?", re.I)
OPEN_Q, CLOSE_Q = "\"“«‘'", "\"”»’'"
WEAK_END = re.compile(r"\b(de|del|la|el|los|las|y|o|para|en|a|al)$|\($", re.I)


def quoted_name(s):
    """The name inside the opening quote at s[0]; handles one level of nested “…” quotes (“Ley del “Día X””)."""
    if not s or s[0] not in OPEN_Q:
        return None
    depth = 0
    for j in range(1, min(len(s), 220)):
        ch = s[j]
        if ch in "“«" and j > 1:
            depth += 1
        elif ch in "”»\"’":
            if depth:
                depth -= 1
                continue
            cand = s[1:j].strip(" ,.;")
            if len(cand) >= 4 and not WEAK_END.search(cand) and cand.count("(") == cand.count(")") and len(cand.split()) >= 2:
                return cand
            return None
    return None


def law_refs(title):
    """[(key, name or None)] in order of appearance."""
    out, seen = [], set()
    for rx in (NEW_LAW, OLD_LAW, YEAR_LAW):
        for m in rx.finditer(title):
            if any(a <= m.start() < b for a, b in seen):
                continue
            seen.add((m.start(), m.end()))
            key = f"{int(m.group(1))}-{m.group(2)}"
            k = KNOWN_AS.match(title[m.end():])
            name = quoted_name(title[m.end() + k.end():]) if k else None
            out.append((m.start(), key, name))
    return [(k, n) for _, k, n in sorted(out)]


CREATE_NAME = re.compile(r"^\W*Para\s+(?:crear|establecer|adoptar|aprobar)\s+(?:la\s+|el\s+)?", re.I)


# ------------------------------------------------------------------ municipios
EXCLUDE = {  # proper names that contain a municipio name but are not about it
    "San Juan": r"San Juan Bautista|San Juan Capestrano|(?:otorgad|expedid|suscrit)[ao]s? en San Juan",
    "Rio Grande": r"Rio Grande de (Loiza|Arecibo|Manati|Anasco)",
    "Ponce": r"Ponce de Leon",
    "Carolina": r"Carolina del (Norte|Sur)",
    "Florida": r"(Estado|estado) de Florida|Florida (International|State|Atlantic)|la Florida",
    "Rincon": r"Felisa Rincon",
    "Manati": r"[Mm]anati (?:antillano|caribeno)",
    "Loiza": r"Represa (?:de )?Loiza|Lago (?:de )?Loiza|Embalse (?:de )?Loiza",
}
# words that may precede a municipio name directly (otherwise "Name Surname" style matches are people or places)
OK_BEFORE = {"Municipio", "Viejo", "Isla", "Islas", "Ciudad", "Pueblo", "Recinto", "Universidad", "Distrito", "Representativo"}


# a barrio, sector or landmark that shares a municipio's name ("barrio Florida", "Punta Salinas", "Culebra Alto")
PLACE_BEFORE = re.compile(r"(?:barrio|bo\.|sector|quebrada|paseo|punta|calle|avenida|ave\.|urbanizacion|urb\.|comunidad|parcelas|"
                          r"carretera|rio|playa|hacienda|condominio|residencial|finca|cerro|monte|lago|ranchos|plaza|represa|embalse|"
                          r"registro de la propiedad(?:,? secci[oó]n \w+)? de|distrito senatorial(?: de)?|(?:otorgad|expedid|suscrit)[ao]s? en)\s+$", re.I)
SURNAME_BEFORE = re.compile(r"([A-Z][a-z]+)\s+$")  # "Gonzalez Arroyo", "Felisa Rincon" (text is de-accented)
SURNAME_AFTER = re.compile(r"^\s+(?!Puerto\b)[A-Z][a-z]+")  # "Arroyo Rodriguez"
PLACE_AFTER = re.compile(r"^\s+(?:Alto|Bajo|Abajo|Arriba|Adentro|Afuera|Norte|Sur|Este|Oeste|Gardens|Heights|Park)\b")


def municipio_finder(names):
    rx = {}
    for n in names:
        d = deaccent(n)
        rx[n] = (re.compile(rf"(?<!\w){re.escape(d)}(?!\w)"), re.compile(EXCLUDE[d]) if d in EXCLUDE else None)

    def find(title):
        t = deaccent(title)
        hits = []
        for n, (r, ex) in rx.items():
            tt = ex.sub("", t) if ex else t
            def ok(x):
                before, after = tt[max(0, x.start() - 45):x.start()], tt[x.end():x.end() + 14]
                if PLACE_BEFORE.search(before) or PLACE_AFTER.match(after):
                    return False
                sb = SURNAME_BEFORE.search(before)
                if sb and sb.group(1) not in OK_BEFORE and x.start() > 0:
                    return False
                if " " not in n and SURNAME_AFTER.match(after):
                    return False
                return True
            if any(ok(x) for x in r.finditer(tt)):
                hits.append(n)
        return hits
    return find


HOUSE_NAMED = re.compile(r"Distrito Representativo\s*(?:N[uú]m(?:ero|\.)?|No\.)?\s*(\d{1,2})", re.I)
SENATE_NAMED = re.compile(r"Distrito Senatorial\s*(?:de\s+|del\s+)?(?:(VIII|VII|VI|IV|V|III|II|I)\b|(San Juan|Bayam[oó]n|Arecibo|Mayag[uü]ez|Aguadilla|Ponce|Guayama|Humacao|Carolina))", re.I)


def districts_named(title, senate):
    by_name = {deaccent(v["name"]).lower(): r for r, v in senate.items()}
    by_name["mayaguez"] = "IV"
    out = []
    for m in HOUSE_NAMED.finditer(title):
        if 1 <= int(m.group(1)) <= 40:
            out.append(f"house:{int(m.group(1))}")
    for m in SENATE_NAMED.finditer(title):
        r = m.group(1).upper() if m.group(1) else by_name.get(deaccent(m.group(2)).lower())
        if r:
            out.append(f"senate:{r}")
    return list(dict.fromkeys(out))


# ------------------------------------------------------------------ amounts
AMOUNT = re.compile(r"\$\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)")


def amounts(title):
    vals = sorted({float(a.replace(",", "")) for a in AMOUNT.findall(title)}, reverse=True)
    return [v for v in vals if v >= 1][:6]


# ------------------------------------------------------------------ similarity
STOP = set("""a al algo algun alguna algunos ante antes como con contra cual cuando de del desde donde durante e el ella
ellas ellos en entre era es esa ese eso esta este esto estos estas fue fueron ha han hasta la las le les lo los mas me
mi mientras muy ni no nos o otra otras otro otros para pero por que quien se sea segun ser si sin sino sobre su sus
tal tambien tanto te tiene toda todas todo todos tras un una uno unos unas y ya
enmendar enmendada enmendado enmiendas enmienda anadir adicionar nuevo nueva nuevos nuevas articulo articulos seccion
secciones inciso incisos capitulo ley leyes num numero conocida conocido fines relacionados relacionadas fin otros
puerto rico rican disponer establecer asimismo dicha dicho mediante cual cuales parte partes vez caso casos""".split())


def similarity(measures):
    from sklearn.feature_extraction.text import TfidfVectorizer
    import numpy as np

    english = lambda t: len(re.findall(r"\b(the|of|to|and|for)\b", t.lower())) >= 3
    pool = [m for m in measures if m["code"] != "NM" and m["action"] != "Felicitación / Reconocimiento" and not english(m["title"])]

    def prep(t):
        t = deaccent(t).lower()
        t = OLD_LAW.sub(lambda x: f" ley_{int(x.group(1))}_{x.group(2)} ", t)
        t = NEW_LAW.sub(lambda x: f" ley_{int(x.group(1))}_{x.group(2)} ", t)
        t = re.sub(r"\d+[\d.,]*", " ", t)
        return t

    vec = TfidfVectorizer(preprocessor=prep, token_pattern=r"(?u)\b[a-z_][a-z_]{2,}\b", stop_words=list(STOP),
                          ngram_range=(1, 2), min_df=2, max_df=0.25, sublinear_tf=True)
    X = vec.fit_transform([m["title"] for m in pool])
    out = {}
    for start in range(0, X.shape[0], 400):
        S = (X[start:start + 400] @ X.T).toarray()
        for i, row in enumerate(S):
            gi = start + i
            row[gi] = 0
            top = np.argsort(-row)[:5]
            out[pool[gi]["id"]] = [(pool[j]["id"], round(float(row[j]), 3)) for j in top if row[j] >= 0.35]
    return out


# ------------------------------------------------------------------ main entry
def apply(measures, leg, stats):
    geo = json.loads((STATIC / "municipios.json").read_text())
    dist = json.loads((STATIC / "districts.json").read_text())
    names = [m["name"] for m in geo["municipios"]]
    find = municipio_finder(names)
    mref = {m["id"]: m for m in measures}

    # ---- per measure: laws, municipios, amounts
    law_names = defaultdict(Counter)
    for m in measures:
        refs = law_refs(m["title"])
        m["laws_referenced"] = list(dict.fromkeys(k for k, _ in refs))
        for k, n in refs:
            if n:
                law_names[k][n] += 1
        m["municipios"] = find(m["title"]) if m["code"] != "NM" else []
        m["districts_named"] = districts_named(m["title"], dist["senate"]) if m["code"] != "NM" else []
        m["amounts"] = amounts(m["title"])

    # ---- law catalog
    created_by = {}
    for m in measures:
        lm = re.match(r"^Ley (\d+)-(\d{4})$", m.get("status_label") or "")
        if m["status"] == "law" and lm:
            created_by[f"{int(lm.group(1))}-{lm.group(2)}"] = m["id"]
    by_law = defaultdict(list)
    for m in measures:
        for k in m["laws_referenced"]:
            by_law[k].append(m)
    # Name: for laws created this term, the name the creating measure gave it; otherwise the most common
    # "conocida como" name in titles. A name already used by a more-cited law is not reused (mis-citations).
    def own_name(k):
        cm = mref.get(created_by.get(k) or "")
        if cm:
            c = CREATE_NAME.match(cm["title"])
            if c:
                return quoted_name(cm["title"][c.end():])
        return None
    names_by_key = {k: own_name(k) or (law_names[k].most_common(1)[0][0] if law_names[k] else None) for k in by_law}
    owner = {}
    for k in sorted(by_law, key=lambda k: -len(by_law[k])):
        n = names_by_key[k]
        if n and n.lower() not in owner:
            owner[n.lower()] = k
    laws = {}
    for k, ms in by_law.items():
        num, year = k.split("-")
        name = names_by_key[k] if names_by_key[k] and owner.get(names_by_key[k].lower()) == k else None
        parties = Counter(a["party"] for m in ms for a in m["authors"] if a["role"] == "author" and not a.get("group"))
        laws[k] = {
            "key": k, "num": int(num), "year": int(year), "name": name, "n": len(ms),
            "passed": sum(m["status"] in PASSED for m in ms), "became_law": sum(m["status"] == "law" for m in ms),
            "topics": [t for t, _ in Counter(m["topics"][0] for m in ms).most_common(3)],
            "parties": dict(parties.most_common()),
            "created_by": created_by.get(k),
            "measures": [m["id"] for m in sorted(ms, key=lambda m: m["filed"] or "", reverse=True)],
        }
    for m in measures:  # how contested is each cited law
        m["laws"] = [{"key": k, "name": laws[k]["name"], "n": laws[k]["n"]} for k in m["laws_referenced"]]
    ranked = sorted(laws.values(), key=lambda L: (-L["n"], -L["year"]))
    for i, L in enumerate(ranked):
        L["rank"] = i + 1
    stats["laws_top"] = [{k: L[k] for k in ("key", "name", "n", "passed", "became_law", "topics", "parties")} for L in ranked[:40]]
    stats["laws_summary"] = {
        "distinct": len(laws), "measures_citing": sum(bool(m["laws_referenced"]) for m in measures),
        "top10_share": round(sum(L["n"] for L in ranked[:10]) / max(1, sum(bool(m["laws_referenced"]) for m in measures)), 4),
    }

    # ---- districts
    house = {int(k): v for k, v in dist["house"].items()}
    senate = dist["senate"]
    muni_house = defaultdict(list)
    for n, ms in house.items():
        for x in ms:
            muni_house[x["m"]].append({"n": n, "part": x["part"]})
    muni_senate = defaultdict(list)  # a municipio split between House districts can span two Senate districts
    for r, sd in senate.items():
        for mu in sd["municipios"]:
            muni_senate[mu].append(r)
    senate_part = {r: {x["m"] for n in sd["house"] for x in house[n] if x["part"] and len(muni_senate[x["m"]]) > 1} for r, sd in senate.items()}
    for L in leg.values():
        pos = L.get("position") or ""
        hm = re.search(r"Representante por Distrito (\d+)", pos)
        sm = re.search(r"Senador(?:a)? Distrito ([IVX]+)", pos)
        if hm:
            n = int(hm.group(1))
            L["district"] = {"kind": "house", "id": str(n), "label": f"Distrito Representativo {n}",
                             "municipios": house[n]}
        elif sm:
            r = sm.group(1)
            L["district"] = {"kind": "senate", "id": r, "label": f"Distrito Senatorial {r} ({senate[r]['name']})",
                             "municipios": [{"m": x, "part": x in senate_part[r]} for x in senate[r]["municipios"]]}
        else:
            L["district"] = {"kind": "at_large", "id": None,
                             "label": "Por Acumulación (representa a todo Puerto Rico)" if pos else None, "municipios": []}

    # ---- per legislator: where their measures point
    for L in leg.values():
        if L["group"]:
            L["geo"] = None
            continue
        own = {x["m"] for x in L["district"]["municipios"]}
        own_tag = f"{L['district']['kind']}:{L['district']['id']}"
        authored = [mref[i] for i in L["measures"] if any(a["lid"] == L["lid"] and a["role"] == "author" for a in mref[i]["authors"])]
        local = [m for m in authored if m["municipios"] or m["districts_named"]]
        in_own = [m for m in local if own & set(m["municipios"]) or own_tag in m["districts_named"]]
        top = Counter(mu for m in local for mu in m["municipios"])
        L["geo"] = {
            "authored": len(authored), "local": len(local), "in_district": len(in_own) if own else None,
            "in_district_share": round(len(in_own) / len(local), 4) if own and local else None,
            "top": [{"m": mu, "n": c, "own": mu in own} for mu, c in top.most_common(10)],
            "measures_in_district": [m["id"] for m in sorted(in_own, key=lambda m: m["filed"] or "", reverse=True)][:40],
        }

    # ---- per municipio
    def bucket(m):
        if m["action"] == "Investigación":
            return "investigacion"
        if m["action"] == "Felicitación / Reconocimiento":
            return "reconocimiento"
        if m["code"] in BILLS:
            return "ley"
        return "otra"

    munis = {}
    for g in geo["municipios"]:
        mu = g["name"]
        ms = [m for m in measures if mu in m["municipios"]]
        by = Counter(bucket(m) for m in ms)
        hd = muni_house[mu]
        reps = [L["lid"] for L in leg.values() if not L["group"] and L["district"]["kind"] == "house" and int(L["district"]["id"]) in {h["n"] for h in hd}]
        sens = [L["lid"] for L in leg.values() if not L["group"] and L["district"]["kind"] == "senate" and L["district"]["id"] in muni_senate[mu]]
        authors = Counter(a["lid"] for m in ms for a in m["authors"] if a["role"] == "author" and not a.get("group"))
        munis[mu] = {
            "name": mu, "slug": slug(mu), "fips": g["fips"], "pop": g["pop"], "poverty": g["poverty"], "income": g["income"],
            "n": len(ms), "per10k": round(len(ms) / g["pop"] * 1e4, 2), "by": dict(by),
            "passed": sum(m["status"] in PASSED for m in ms),
            "house": hd, "senate": muni_senate[mu], "reps": reps, "senators": sens,
            "authors": [{"lid": l, "n": c, "local": l in reps or l in sens} for l, c in authors.most_common(8)],
            "measures": [m["id"] for m in sorted(ms, key=lambda m: m["filed"] or "", reverse=True)],
        }
    stats["geo"] = {
        "viewBox": geo["viewBox"],
        "shapes": [{"name": g["name"], "slug": slug(g["name"]), "path": g["path"], "c": g["c"]} for g in geo["municipios"]],
        "municipios": [{k: v for k, v in x.items() if k not in ("measures", "authors", "reps", "senators", "house")} for x in munis.values()],
        "with_mention": sum(bool(m["municipios"]) for m in measures),
        "bills_with_mention": sum(bool(m["municipios"]) for m in measures if m["code"] in BILLS),
        "bills": sum(m["code"] in BILLS for m in measures),
        "census_source": geo["source"], "district_source": dist["source"], "district_url": dist["source_url"],
    }
    dl = [L["geo"] for L in leg.values() if not L["group"] and L["district"]["kind"] != "at_large" and L["geo"]["local"] >= 5]
    stats["geo"]["district_share_median"] = sorted(x["in_district_share"] for x in dl)[len(dl) // 2] if dl else None

    # ---- similarity
    sims = similarity(measures)
    def skeleton(t):  # title without numbers, dates and place names
        t = deaccent(t).lower()
        t = re.sub(r"\d+[\d.,\-]*|\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b", " ", t)
        for n in names:
            t = t.replace(deaccent(n).lower(), " ")
        return re.sub(r"\W+", " ", t).strip()

    def tag(a, b, sc):
        if sc < 0.85:
            return None
        if a["title"].strip() == b["title"].strip():
            return "same"
        if skeleton(a["title"]) == skeleton(b["title"]):
            return "template"
        return "near"
    for m in measures:
        m["similar"] = [{"id": j, "s": sc, **({"tag": tg} if (tg := tag(m, mref[j], sc)) else {})} for j, sc in sims.get(m["id"], [])]

    # ---- highlights (facts stated against the typical case)
    hl_counts = Counter()
    law_days = sorted(m["days_to_law"] for m in measures if m["status"] == "law" and m["days_to_law"] is not None)
    p10 = law_days[len(law_days) // 10] if law_days else None
    med = law_days[len(law_days) // 2] if law_days else None
    bills = [m for m in measures if m["code"] in BILLS]
    nl = Counter(len(m["laws_referenced"]) for m in bills)
    def share_at_least(k):
        return sum(c for n, c in nl.items() if n >= k) / max(1, len(bills))
    wide = next((k for k in range(2, 30) if share_at_least(k) <= 0.03), 99)
    real_parties = lambda m: {a["party"] for a in m["authors"] if not a.get("group") and a["party"] not in ("I", "Sin partido")}
    multi = [m for m in bills if len(real_parties(m)) >= 2]
    multi_share = len(multi) / max(1, len(bills))
    for m in measures:
        h = []
        if p10 is not None and m["status"] == "law" and m["days_to_law"] is not None and m["days_to_law"] <= p10:
            h.append({"k": "rapida", "t": f"Se convirtió en ley en {m['days_to_law']} días, entre el 10% más rápido; la mitad de las leyes de este cuatrienio tardó más de {med} días."})
        if m["code"] in BILLS and len(m["laws_referenced"]) >= wide:
            h.append({"k": "amplia", "t": f"Cita {len(m['laws_referenced'])} leyes distintas en su título; {only(share_at_least(len(m['laws_referenced'])))} de los proyectos y resoluciones conjuntas cita tantas."})
        parties = sorted(real_parties(m))
        if m["code"] in BILLS and len(parties) >= 2 and multi_share < 0.25:
            h.append({"k": "bipartidista", "t": f"Sus autores y coautores son de partidos distintos ({', '.join(parties)}); {only(multi_share)} de los proyectos y resoluciones conjuntas tiene esa combinación."})
        for e in m["events"]:
            v = e.get("votes")
            if not v or not v["no"]:
                continue
            body = "el Senado" if "senado" in e["name"].lower() else ("la Cámara" if "cámara" in e["name"].lower() or "camara" in e["name"].lower() else "la votación")
            nm = e["name"].lower()
            won = "no" if "derrot" in nm else ("yes" if re.search(r"aprob|concurre", nm) else ("yes" if v["yes"] > v["no"] else "no"))
            # one entry per vote: several unusual facts about the same vote become one sentence
            ks, parts = [], []
            pl = lambda n, one, many: f"{n} {one if n == 1 else many}"
            tally = f"{v['yes']} a favor, {v['no']} en contra" + (f", {pl(v['abstain'], 'abstención', 'abstenciones')}" if v["abstain"] else "") + (f" y {pl(v['absent'], 'ausencia', 'ausencias')}" if v["absent"] else "")
            if abs(v["yes"] - v["no"]) <= 3:
                ks.append("renida")
            if won == "no" and v["yes"] > v["no"]:
                ks.append("abstenciones")
                parts.append("tuvo más votos a favor que en contra, pero no alcanzó los votos requeridos")
            roll = e.get("roll")
            if roll and not roll["voice"]:
                bp = roll["by_party"]
                biggest = max(bp, key=lambda p: sum(bp[p].values()))
                c = bp[biggest]
                present = c.get("yes", 0) + c.get("no", 0) + c.get("abstain", 0)
                pm = next((k for k in ("yes", "no") if c.get(k, 0) * 2 > present), None)  # an actual majority of those present
                if pm and pm != won:
                    ks.append("contra_mayoria")
                    parts.append(f"{c[pm]} de los {present} miembros presentes de la delegación {biggest}, la más grande, votaron {'a favor' if pm == 'yes' else 'en contra'}")
                elif won == "no" and c.get("abstain", 0) * 2 > present:
                    parts.append(f"{c['abstain']} de los {present} miembros presentes de la delegación {biggest}, la más grande, se abstuvieron")
            if ks:
                res = "aprobada" if won == "yes" else "derrotada"
                t = f"{e['name']} ({fdate(e['date'])}): {tally}. Fue {res}"
                t += (": " + "; ".join(parts) + ".") if parts else (" por un margen de " + str(abs(v["yes"] - v["no"])) + (" voto." if abs(v["yes"] - v["no"]) == 1 else " votos."))
                if won == "no":  # say so if it was later reconsidered and passed
                    later = next((x for x in m["events"][m["events"].index(e) + 1:] if x.get("votes") and re.search(r"aprob", x["name"].lower())), None)
                    if later:
                        t += f" Luego fue reconsiderada y aprobada ({later['votes']['yes']} a favor, {later['votes']['no']} en contra, {fdate(later['date'])})."
                    elif m["status"] == "law":
                        t += " Luego fue reconsiderada y se convirtió en ley."
                h.append({"k": ks[0], "ks": ks, "t": t})
        if m["status"] == "vetoed":
            ve = [e for e in m["events"] if e.get("votes")]
            if len(ve) >= 2 and all(e["votes"]["no"] == 0 for e in ve):
                h.append({"k": "veto_unanime", "t": "Fue vetada a pesar de que no recibió votos en contra en ninguna de sus votaciones registradas."})
        for x in h:
            x.setdefault("ks", [x["k"]])
        m["highlights"] = h
        for x in {k for x in h for k in x["ks"]}:
            hl_counts[x] += 1
    stats["highlights"] = {
        "counts": dict(hl_counts), "median_days_to_law": med, "p10_days_to_law": p10, "wide_threshold": wide,
        "multi_party_share": round(multi_share, 4),
        "examples": {k: [m["id"] for m in sorted((m for m in measures if any(k in x["ks"] for x in m["highlights"])),
                                                 key=lambda m: (m["last_action"] or {}).get("date") or "", reverse=True)[:6]]
                     for k in hl_counts},
    }

    (OUT / "laws.json").write_text(json.dumps(ranked, ensure_ascii=False))
    (OUT / "municipios.json").write_text(json.dumps(list(munis.values()), ensure_ascii=False))
    print(f"enrich: {len(laws)} laws cited, {stats['geo']['with_mention']} measures name a municipio, "
          f"highlights {dict(hl_counts)}")
    return {"municipio_names": names}
