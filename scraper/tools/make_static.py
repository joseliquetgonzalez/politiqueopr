"""
One-off generator for scraper/static/*.json (committed; re-run only if sources change).

  municipios.json  78 municipios: name, FIPS, SVG outline, population, poverty rate, median household income
  districts.json   the 40 representative districts (municipios, "part" when split) and the 8 senatorial districts

Sources
  Boundaries  US Census Bureau, Cartographic Boundary File cb_2023_us_county_5m (PR municipios = county equivalents)
  Population  ACS 5-year 2019-2023, table B01003
  Poverty     ACS 5-year 2019-2023, table B17001 (below poverty level / population for whom status is determined)
  Income      ACS 5-year 2019-2023, table B19013 (median household income, 2023 dollars)
  Districts   Séptima Junta Constitucional de Revisión de Distritos Electorales (2022),
              "Descripción y análisis poblacional por municipios y barrios — Distritos Representativos"

Requires: pip install pyshp pdfplumber
"""
import io
import json
import math
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

import pdfplumber
import requests
import shapefile

OUT = Path(__file__).resolve().parent.parent / "static"
UA = {"User-Agent": "politiqueo-civic-tracker/0.1 (open legislative data project)"}
ACS = "https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-{}.dat"
SHP = "https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_5m.zip"
JUNTA = "https://juntaconstitucionalderedistribucion.pr/wp-content/uploads/2022/07/Descripcion_y_analisis_poblacional_distritos-representativos.pdf"
SENATE = {"I": "San Juan", "II": "Bayamón", "III": "Arecibo", "IV": "Aguadilla", "V": "Ponce", "VI": "Guayama", "VII": "Humacao", "VIII": "Carolina"}
ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"]


def acs(table, cols):
    rows = {}
    with requests.get(ACS.format(table), headers=UA, stream=True, timeout=600) as r:
        r.raise_for_status()
        head = None
        for line in (l.decode("utf-8") for l in r.iter_lines()):
            if head is None:
                head = line.split("|")
                continue
            if line.startswith("0500000US72"):
                f = dict(zip(head, line.split("|")))
                rows[f["GEO_ID"][-3:]] = {c: float(f[c]) for c in cols}
    return rows


def simplify(pts, tol):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-12
    best, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / norm
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[: idx + 1], tol)[:-1] + simplify(pts[idx:], tol)


def geometry():
    z = zipfile.ZipFile(io.BytesIO(requests.get(SHP, headers=UA, timeout=300).content))
    r = shapefile.Reader(shp=io.BytesIO(z.read("cb_2023_us_county_5m.shp")), dbf=io.BytesIO(z.read("cb_2023_us_county_5m.dbf")),
                         shx=io.BytesIO(z.read("cb_2023_us_county_5m.shx")), encoding="utf-8")
    shapes = {}
    for sr in r.iterShapeRecords():
        rec = sr.record.as_dict()
        if rec["STATEFP"] != "72":
            continue
        s = sr.shape
        parts = list(s.parts) + [len(s.points)]
        rings = [s.points[parts[i]:parts[i + 1]] for i in range(len(parts) - 1)]
        # leave out Mona, Monito and Desecheo (uninhabited, far west) so the main island fills the map
        rings = [g for g in rings if sum(x for x, _ in g) / len(g) > -67.3]
        shapes[rec["COUNTYFP"]] = {"name": rec["NAME"], "rings": rings}
    # equirectangular projection scaled by cos(lat) — accurate enough for an island this size
    lat0 = 18.2
    k = math.cos(math.radians(lat0))
    allp = [(x * k, -y) for v in shapes.values() for ring in v["rings"] for x, y in ring]
    minx, miny = min(p[0] for p in allp), min(p[1] for p in allp)
    maxx, maxy = max(p[0] for p in allp), max(p[1] for p in allp)
    W = 1000
    sc = W / (maxx - minx)
    H = round((maxy - miny) * sc)
    for v in shapes.values():
        d = []
        for ring in v["rings"]:
            pts = [((x * k - minx) * sc, (-y - miny) * sc) for x, y in ring]
            h = len(pts) // 2  # closed ring: simplify each half so the endpoints differ
            pts = simplify(pts[: h + 1], 0.35)[:-1] + simplify(pts[h:], 0.35)
            if len(pts) < 4:
                continue
            area = abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2
            if area < 0.6:  # drop specks (tiny cays), keep Vieques/Culebra/Mona
                continue
            d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
        v["path"] = "".join(d)
        xs = [((x * k - minx) * sc) for ring in v["rings"] for x, _ in ring]
        ys = [((-y - miny) * sc) for ring in v["rings"] for _, y in ring]
        big = max(v["rings"], key=len)
        bx = [((x * k - minx) * sc) for x, _ in big]
        by = [((-y - miny) * sc) for _, y in big]
        v["c"] = [round(sum(bx) / len(bx), 1), round(sum(by) / len(by), 1)]
        del v["rings"]
    return shapes, (W, H)


def districts():
    pdf = pdfplumber.open(io.BytesIO(requests.get(JUNTA, headers=UA, timeout=300).content))
    raw, senate_of, cur = {}, {}, None
    for pg in pdf.pages:
        txt = pg.extract_text() or ""
        for m in re.finditer(r"Distrito Senatorial .*? ([IVX]+):", txt):
            cur = m.group(1)
        for t in pg.find_tables():
            for row in t.rows:
                _, top, _, bottom = row.bbox
                cell = pg.crop((0, top, pg.width, bottom)).extract_text() or ""
                nums = re.findall(r"(?<![\d,.])(\d{2})(?![\d,.%])", cell)
                if not nums:
                    continue
                n = int(nums[0])
                senate_of[n] = cur
                for l in cell.split("\n"):
                    l = re.sub(r"\s+[\d,\-.%\s]+$", "", re.sub(r"^\d{2}\s+", "", l.strip()))
                    if l.startswith("-"):
                        raw.setdefault(n, []).append(l.lstrip("- ").strip())
                    elif l and not l.startswith("•") and re.fullmatch(r"[A-ZÁÉÍÓÚÑ][\wáéíóúñü]+( [\wÁÉÍÓÚáéíóúñü]+)*( \(parte\))?", l) \
                            and l not in ("Distrito Municipios Población Relativa", "Cantidad"):
                        raw.setdefault(n, []).append(l)
    return raw, senate_of


def main():
    OUT.mkdir(exist_ok=True)
    shapes, (W, H) = geometry()
    pop = acs("b01003", ["B01003_E001"])
    pov = acs("b17001", ["B17001_E001", "B17001_E002"])
    inc = acs("b19013", ["B19013_E001"])
    munis = []
    for fips, v in sorted(shapes.items(), key=lambda t: t[1]["name"]):
        name = v["name"]
        munis.append({
            "name": name, "fips": fips, "path": v["path"], "c": v["c"],
            "pop": int(pop[fips]["B01003_E001"]),
            "poverty": round(pov[fips]["B17001_E002"] / pov[fips]["B17001_E001"], 4),
            "income": int(inc[fips]["B19013_E001"]),
        })
    names = {m["name"] for m in munis}
    assert len(munis) == 78, len(munis)
    (OUT / "municipios.json").write_text(json.dumps({"viewBox": [W, H], "municipios": munis,
        "source": "U.S. Census Bureau, ACS 5-year 2019–2023 (B01003, B17001, B19013); Cartographic Boundary Files 2023"}, ensure_ascii=False))

    raw, senate_of = districts()
    alias = {"Culebras": "Culebra"}
    house = {}
    for n, items in sorted(raw.items()):
        seen = []
        for it in items:
            part = it.endswith("(parte)")
            nm = alias.get(it.replace(" (parte)", ""), it.replace(" (parte)", ""))
            if nm not in names:  # barrios mis-read as municipios (e.g. "Sabana Hoyos")
                continue
            if not any(s["m"] == nm for s in seen):
                seen.append({"m": nm, "part": part})
        house[n] = seen
    assert sorted(house) == list(range(1, 41)), sorted(house)
    where = defaultdict(list)
    for n, ms in house.items():
        for x in ms:
            where[x["m"]].append(x["part"])
    assert set(where) == names, names - set(where)
    for nm, parts in where.items():  # a whole municipio sits in exactly one district; a split one in several
        assert (len(parts) == 1 and not parts[0]) or (len(parts) > 1 and all(parts)), (nm, parts)
    senate = {}
    for n, s in senate_of.items():
        senate.setdefault(s, []).append(n)
    assert sorted(senate) == sorted(ROMAN) and all(len(v) == 5 for v in senate.values()), senate
    out = {
        "house": {str(n): ms for n, ms in house.items()},
        "senate": {r: {"name": SENATE[r], "house": sorted(senate[r]),
                       "municipios": sorted({x["m"] for n in senate[r] for x in house[n]})} for r in ROMAN},
        "source": "Séptima Junta Constitucional de Revisión de Distritos Electorales (2022)",
        "source_url": JUNTA,
    }
    (OUT / "districts.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print("ok", len(munis), "municipios;", len(house), "house districts;", len(senate), "senate districts")


if __name__ == "__main__":
    sys.exit(main())
