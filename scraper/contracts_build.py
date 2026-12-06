"""Turn the raw Registro de Contratos months (data/contracts/) into the site's contract data.

Contractors have no public ID in the registry, so they are grouped by name after normalizing punctuation and
case ("TESLA PUERTO RICO, LLC." = "TESLA PUERTO RICO LLC"). Two different people with the exact same name
would be merged; every contractor page says so.

Outputs
  web/data/contracts.json                 overview, patterns and per-agency data (server-side, static pages)
  web/public/contratos/index.json         every contractor: slug, name, contracts, total (search)
  web/public/contratos/c/<shard>.json     every contractor's contracts, in 64 files loaded on demand
"""
import glob
import html
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "contracts"
WEB = ROOT / "web" / "data"
PUB = ROOT / "web" / "public" / "contratos"
SHARDS = 64
DETAILS = "https://consultacontratos.ocpr.gov.pr/contract/details?contractid="
DOC = "https://consultacontratos.ocpr.gov.pr/contract/downloaddocument?code="
RETRO_DAYS = 30  # signed more than a month after the contract period began
CORRECTIONS = ROOT / "scraper" / "static" / "contract_corrections.json"  # amounts verified against the contract document
ATYP_RATIO, ATYP_MIN = 10_000, 100e6  # label (never drop) amounts this many times the typical comparable contract
AMEND = RAW / "amendments.json"
AMEND_SEED = ROOT / "scraper" / "seed" / "amendments.json"

# the registry returns some category names in English; use the Spanish name the registry also uses
EN = {
    "ADVERTISING, REPRESENTATION, OR ARTISTIC SERVICES": "SERVICIOS DE PUBLICIDAD, DE REPRESENTACIÓN O ARTÍSTICOS",
    "EDUCATION, TRAINING, AND ORIENTATION SERVICES": "SERVICIOS EDUCATIVOS, DE ADIESTRAMIENTO Y DE ORIENTACIONES",
    "HEALTH-RELATED SERVICES": "SERVICIOS RELACIONADOS CON LA SALUD",
    "CONSULTING SERVICES": "SERVICIOS DE CONSULTORÍA",
    "TECHNICAL SERVICES": "SERVICIOS TÉCNICOS",
    "FINANCIAL AND NON-FINANCIAL AGREEMENTS": "ACUERDOS FINANCIEROS Y NO FINANCIEROS",
    "PROFESSIONAL SERVICES": "SERVICIOS PROFESIONALES",
    "PURCHASE, SALE AND LEASE OF EQUIPMENT, VEHICLES, AND OTHERS": "COMPRA, VENTA Y ALQUILER DE EQUIPO, VEHÍCULOS Y OTROS",
    "SERVICES RELATED TO INFORMATION TECHNOLOGY SYSTEMS": "SERVICIOS RELACIONADOS A LOS SISTEMAS DE INFORMACIÓN",
    "NON-PROFESSIONAL PERSONAL SERVICES": "SERVICIOS PERSONALES NO PROFESIONALES",
    "PURCHASE, SALE, LEASE AND/OR DEVELOPMENT OF REAL PROPERTY": "COMPRA, VENTA, ALQUILER Y/O DESARROLLO DE INMUEBLES",
    "CONSTRUCTION AND REPAIR OF STRUCTURES": "CONSTRUCCIÓN Y REPARACIÓN DE ESTRUCTURAS",
    "CONSTRUCTION AND REPAIR OF PUBLIC ROADS": "CONSTRUCCIÓN Y REPARACIÓN DE VÍAS PÚBLICAS",
    "PURCHASE AND SALE OF WORKS OF ART AND HISTORICAL TREASURES": "COMPRA Y VENTA DE OBRAS DE ARTES Y TESOROS HISTÓRICOS",
    "PURCHASE OF MATERIALS, SUPPLIES AND GOODS": "COMPRA DE MATERIALES, SUMINISTROS Y EFECTOS",
    "MISCELLANEOUS NON-PERSONAL SERVICES": "SERVICIOS MISCELÁNEOS NO PERSONALES",
    "FUND TRANSFER": "TRANSFERENCIA DE FONDOS",
    "LOANS AND SCHOLARSHIPS": "PRÉSTAMOS Y BECAS",
    "INSURANCE ACQUISITION": "ADQUISICIÓN DE SEGUROS",
    "WASTE COLLECTION AND RECYCLING": "RECOGIDO DE DESPERDICIOS Y RECICLAJE",
    "INTERAGENCY": "INTERAGENCIALES",
}


def cat(s):
    if not s:
        return "Sin categoría"
    s = EN.get(s, s).replace(" y DE ", " Y DE ")
    return s[:1] + s[1:].lower()


def day(v):
    """'/Date(1794286800000)/' -> 'YYYY-MM-DD' in Puerto Rico time (UTC-4, no daylight saving)."""
    if not v:
        return None
    ms = int(re.search(r"-?\d+", v).group(0))
    return (datetime(1970, 1, 1) + timedelta(milliseconds=ms) - timedelta(hours=4)).date().isoformat()


def key(name):
    s = html.unescape(name or "").upper()
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"[^A-Z0-9&]+", " ", s).strip()
    return re.sub(r"\s+", " ", s)


def slug(k):
    return re.sub(r"[^a-z0-9]+", "-", k.lower()).strip("-")[:80] or "sin-nombre"


def shard(s):
    """Same hash as web/lib/contracts.ts, so the browser knows which file holds a contractor."""
    h = 0
    for ch in s:
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h % SHARDS


def load_amendments():
    have = json.loads(AMEND_SEED.read_text()) if AMEND_SEED.exists() else {}
    if AMEND.exists():
        have.update(json.loads(AMEND.read_text()))
    return have


def amendments(r, raw, fixes):
    """A contract's amendments in order, each with the change in amount it registered and, when it was
    signed more than RETRO_DAYS after the contract (as last extended) had already ended, how many days after."""
    out, end = [], r["to"]
    for a in sorted(raw, key=lambda a: (day(a["grant"]) or "", len(a["l"] or ""), a["l"] or "")):
        g, to = day(a["grant"]), day(a["to"])
        x = {"l": a["l"] or "?", "id": a["id"], "grant": g, "to": to, "amt": float(a["amt"] or 0), "doc": a["doc"],
             "cancel": day(a["cancel"]), "after": 0, "atyp": 0}
        fx = fixes.get(str(a["id"]))
        if fx:
            x["fix"], x["amt"] = x["amt"], float(fx["amount"])
        if g and end and (datetime.fromisoformat(g) - datetime.fromisoformat(end)).days > RETRO_DAYS:
            x["after"] = (datetime.fromisoformat(g) - datetime.fromisoformat(end)).days
        if to and not x["cancel"] and (not end or to > end):
            end = to
        out.append(x)
    return out


def load():
    rows, seen = [], set()
    for f in sorted(glob.glob(str(RAW / "20*.json"))):
        for r in json.loads(Path(f).read_text()):
            if r["ContractId"] in seen:
                continue
            seen.add(r["ContractId"])
            rows.append(r)
    return rows


def apply(stats, term_start="2025-01-01"):
    raw = load()
    if not raw:
        print("contracts: no data")
        return None
    fixes = json.loads(CORRECTIONS.read_text()) if CORRECTIONS.exists() else {}
    am_raw = load_amendments()
    rows = []
    for r in raw:
        g = day(r["DateOfGrant"])
        if not g or g < term_start:
            continue
        a, b = day(r["EffectiveDateFrom"]), day(r["EffectiveDateTo"])
        names = [html.unescape(c["Name"]).strip().rstrip(",") for c in r["Contractors"] or [] if c.get("Name")]
        rows.append({
            "id": r["ContractId"], "num": r["ContractNumber"], "ent": html.unescape(r["EntityName"] or str(r["EntityId"])),
            "grant": g, "from": a, "to": b, "amt": float(r["AmountToPay"] or 0), "cat": cat(r["ServiceGroup"]),
            "svc": (r["Service"] or "").capitalize(), "doc": r["DocumentWithoutSocialSecurityId"],
            "cancel": day(r["CancellationDate"]), "amend": bool(r["HasAmendments"]), "who": names,
            "late": (datetime.fromisoformat(g) - datetime.fromisoformat(a)).days if a and g > a else 0,
        })
        fx = fixes.get(str(r["ContractId"]))
        if fx:
            rows[-1]["fix"] = {"registered": rows[-1]["amt"], "source": fx["source"]}
            rows[-1]["amt"] = float(fx["amount"])
        ak = f'{r["EntityId"]}|{r["ContractNumber"]}'
        rows[-1]["am_ok"] = not r["HasAmendments"] or ak in am_raw
        rows[-1]["am"] = amendments(rows[-1], am_raw[ak]["a"], fixes) if r["HasAmendments"] and ak in am_raw else []
        rows[-1]["adds"] = sum(a["amt"] for a in rows[-1]["am"] if not a["cancel"])

    # atypical: far above the typical contract of the same entity and service (or of the entity, if few)
    grp, ent_amts = defaultdict(list), defaultdict(list)
    for r in rows:
        if r["amt"] > 0:
            grp[(r["ent"], r["svc"])].append(r["amt"])
            ent_amts[r["ent"]].append(r["amt"])
    med = {k: median(v) for k, v in grp.items() if len(v) >= 5}
    emed = {k: median(v) for k, v in ent_amts.items()}
    for r in rows:
        base = med.get((r["ent"], r["svc"])) or emed.get(r["ent"])
        r["atyp"] = round(r["amt"] / base) if base and r["amt"] >= ATYP_MIN and r["amt"] >= ATYP_RATIO * base else 0
        for a in r["am"]:
            a["atyp"] = round(a["amt"] / base) if base and a["amt"] >= ATYP_MIN and a["amt"] >= ATYP_RATIO * base else 0

    # ---- contractors
    disp = defaultdict(Counter)
    for r in rows:
        r["keys"] = []
        for n in r["who"]:
            k = key(n)
            if k:
                disp[k][n] += 1
                r["keys"].append(k)
    slugs, used = {}, Counter()
    for k in sorted(disp):
        s = slug(k)
        used[s] += 1
        slugs[k] = s if used[s] == 1 else f"{s}-{used[s]}"
    by_c = defaultdict(list)
    for r in rows:
        for k in r["keys"]:
            by_c[k].append(r)

    ents = sorted({r["ent"] for r in rows})
    eidx = {e: i for i, e in enumerate(ents)}
    cats = sorted({r["cat"] for r in rows})
    cidx = {c: i for i, c in enumerate(cats)}

    PUB.mkdir(parents=True, exist_ok=True)
    (PUB / "c").mkdir(exist_ok=True)
    index, shards = [], defaultdict(dict)
    for k, rs in by_c.items():
        s = slugs[k]
        total = sum(r["amt"] for r in rs if not r["cancel"])  # rescinded contracts are listed, not counted
        shared = sum(r["amt"] for r in rs if len(r["keys"]) > 1 and not r["cancel"])
        index.append([s, disp[k].most_common(1)[0][0], len(rs), round(total), len({r["ent"] for r in rs}), round(shared)])
        shards[shard(s)][s] = {
            "name": disp[k].most_common(1)[0][0], "aka": [n for n, _ in disp[k].most_common()[1:4]],
            "c": [[r["id"], r["num"], eidx[r["ent"]], r["grant"], r["from"], r["to"], r["amt"], cidx[r["cat"]], r["svc"],
                   r["doc"], r["cancel"], int(r["amend"]), r["late"], len(r["keys"]), r["atyp"],
                   r["fix"]["registered"] if r.get("fix") else 0, r["adds"],
                   [[a["l"], a["id"], a["grant"], a["to"], a["amt"], a["doc"], 1 if a["cancel"] else 0, a["after"], a["atyp"],
                     a.get("fix", 0)] for a in r["am"]]] for r in sorted(rs, key=lambda r: r["grant"], reverse=True)],
        }
    index.sort(key=lambda x: -x[3])
    (PUB / "index.json").write_text(json.dumps({"ents": ents, "cats": cats, "rows": index}, ensure_ascii=False, separators=(",", ":")))
    for i in range(SHARDS):
        (PUB / "c" / f"{i}.json").write_text(json.dumps({"ents": ents, "cats": cats, "by": shards.get(i, {})}, ensure_ascii=False, separators=(",", ":")))

    # ---- overview
    live = [r for r in rows if not r["cancel"]]
    total = sum(r["amt"] for r in live)
    months = Counter()
    amt_m = Counter()
    for r in live:
        months[r["grant"][:7]] += 1
        amt_m[r["grant"][:7]] += r["amt"]
    by_cat = Counter()
    for r in live:
        by_cat[r["cat"]] += r["amt"]

    def brief(r):
        return {"id": r["id"], "num": r["num"], "ent": r["ent"], "who": r["who"], "slugs": [slugs[k] for k in r["keys"]],
                "grant": r["grant"], "from": r["from"], "to": r["to"], "amt": r["amt"], "cat": r["cat"], "svc": r["svc"],
                "doc": r["doc"], "late": r["late"], "amend": r["amend"], "atyp": r["atyp"],
                "adds": r["adds"], "nam": len(r["am"]),
                **({"fix": r["fix"]} if r.get("fix") else {})}

    def am_brief(r, a):
        return {**brief(r), "am": {"l": a["l"], "id": a["id"], "grant": a["grant"], "to": a["to"], "amt": a["amt"],
                                   "doc": a["doc"], "after": a["after"], "atyp": a["atyp"]}}

    retro = [r for r in live if r["late"] > RETRO_DAYS and r["amt"] > 0]
    ent_out = []
    by_e = defaultdict(list)
    for r in live:
        by_e[r["ent"]].append(r)
    for e, rs in by_e.items():
        t = sum(r["amt"] for r in rs)
        per = Counter()
        for r in rs:
            for k in r["keys"]:
                per[k] += r["amt"]
        top = per.most_common(15)
        ent_out.append({
            "slug": slug(key(e)), "name": e, "n": len(rs), "total": round(t),
            "contractors": len(per), "top1_share": round(top[0][1] / t, 4) if t and top else None,
            "top5_share": round(sum(v for _, v in top[:5]) / t, 4) if t else None,
            "retro": sum(1 for r in rs if r["late"] > RETRO_DAYS), "retro_amt": round(sum(r["amt"] for r in rs if r["late"] > RETRO_DAYS)),
            "median_late": round(median([r["late"] for r in rs if r["late"] > RETRO_DAYS])) if any(r["late"] > RETRO_DAYS for r in rs) else None,
            "amended": sum(r["amend"] for r in rs),
            "adds": round(sum(r["adds"] for r in rs)),
            "grew": [brief(r) for r in sorted((r for r in rs if r["adds"] > 0), key=lambda r: -r["adds"])[:10]],
            "after_expiry": sum(1 for r in rs for a in r["am"] if a["after"] and not a["cancel"]),
            "top": [{"slug": slugs[k], "name": disp[k].most_common(1)[0][0], "amt": round(v),
                     "n": sum(1 for r in rs if k in r["keys"])} for k, v in top],
            "cats": [[c, round(v)] for c, v in Counter({c: sum(r["amt"] for r in rs if r["cat"] == c) for c in {r["cat"] for r in rs}}).most_common(8)],
            "largest": [brief(r) for r in sorted(rs, key=lambda r: -r["amt"])[:20]],
            "retro_list": [brief(r) for r in sorted((r for r in rs if r["late"] > RETRO_DAYS and r["amt"] > 0), key=lambda r: -r["amt"])[:20]],
            "by_month": {m: c for m, c in sorted(Counter(r["grant"][:7] for r in rs).items())},
        })
    ent_out.sort(key=lambda e: -e["total"])
    multi = sorted(((k, len({r["ent"] for r in rs}), sum(r["amt"] for r in rs if not r["cancel"])) for k, rs in by_c.items()), key=lambda x: (-x[1], -x[2]))[:25]

    out = {
        "source": "https://consultacontratos.ocpr.gov.pr/", "details": DETAILS, "doc": DOC,
        "from": min(r["grant"] for r in rows), "to": max(r["grant"] for r in rows),
        "n": len(rows), "n_live": len(live), "cancelled": len(rows) - len(live), "total": round(total),
        "contractors": len(by_c), "entities": len(by_e), "zero_amount": sum(1 for r in live if r["amt"] == 0),
        "amended": sum(r["amend"] for r in live), "no_doc": sum(1 for r in live if not r["doc"]),
        "retro": {"n": len(retro), "amt": round(sum(r["amt"] for r in retro)), "days": RETRO_DAYS,
                  "share": round(len(retro) / max(1, sum(1 for r in live if r["amt"] > 0)), 4),
                  "median_days": round(median([r["late"] for r in retro])) if retro else None,
                  "largest": [brief(r) for r in sorted(retro, key=lambda r: -r["amt"])[:25]]},
        "by_month": [{"m": m, "n": months[m], "amt": round(amt_m[m])} for m in sorted(months)],
        "by_cat": [[c, round(v)] for c, v in by_cat.most_common()],
        "largest": [brief(r) for r in sorted(live, key=lambda r: -r["amt"])[:50]],
        "top_contractors": [{"slug": s, "name": n, "n": c, "amt": t, "ents": e, "shared": sh} for s, n, c, t, e, sh in index[:50]],
        "most_agencies": [{"slug": slugs[k], "name": disp[k].most_common(1)[0][0], "ents": ne, "amt": round(t)} for k, ne, t in multi],
        "agencies": ent_out,
        "atypical": [brief(r) for r in sorted((r for r in live if r["atyp"]), key=lambda r: -r["amt"])],
        "corrections": [brief(r) for r in live if r.get("fix")],
        "amendments": amend_summary(live, am_brief, brief),
    }
    (WEB / "contracts.json").write_text(json.dumps(out, ensure_ascii=False))
    stats["contracts"] = {k: out[k] for k in ("from", "to", "n_live", "total", "contractors", "entities")}
    print(f"contracts: {len(rows)} contracts, {len(by_c)} contractors, {len(by_e)} agencies, ${total/1e9:.2f}B")
    return out


def amend_summary(live, am_brief, brief):
    marked = [r for r in live if r["amend"]]
    got = [r for r in marked if r["am_ok"]]
    ams = [(r, a) for r in got for a in r["am"] if not a["cancel"]]
    after = [(r, a) for r, a in ams if a["after"]]
    grew = [r for r in got if r["adds"] > 0]
    ratio = [r for r in grew if r["amt"] > 0 and r["adds"] >= 1e6]
    return {
        "marked": len(marked), "fetched": len(got), "n": len(ams), "adds": round(sum(r["adds"] for r in got)),
        "increased": len(grew), "decreased": sum(1 for r in got if r["adds"] < 0),
        "no_change": sum(1 for r in got if r["am"] and all(a["amt"] == 0 for a in r["am"])),
        "orig_of_grew": round(sum(r["amt"] for r in grew)), "adds_of_grew": round(sum(r["adds"] for r in grew)),
        "grew": [brief(r) for r in sorted(grew, key=lambda r: -r["adds"])[:30]],
        "grew_ratio": [brief(r) for r in sorted(ratio, key=lambda r: -r["adds"] / r["amt"])[:20]],
        "after_expiry": {"n": len(after), "contracts": len({r["id"] for r, _ in after}), "days": RETRO_DAYS,
                         "amt": round(sum(a["amt"] for _, a in after)),
                         "median_days": round(median([a["after"] for _, a in after])) if after else None,
                         "largest": [am_brief(r, a) for r, a in sorted(after, key=lambda x: -x[1]["amt"])[:25]]},
        "atypical": [am_brief(r, a) for r, a in ams if a["atyp"]],
        "from_zero": sum(1 for r in grew if r["amt"] == 0),
    }


if __name__ == "__main__":
    apply({})
