"""Open data downloads: CSV files of everything the site shows, written to web/public/datos/.

UTF-8 with BOM so Excel opens accents correctly. One row per item; lists joined with "; ".
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web" / "data"
OUT = ROOT / "web" / "public" / "datos"


def write(name, header, rows):
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / name, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(header)
        n = 0
        for r in rows:
            w.writerow(r)
            n += 1
    return {"file": name, "rows": n, "bytes": (OUT / name).stat().st_size}


J = "; ".join
VOTE = {"yes": "a favor", "no": "en contra", "abstain": "abstenido", "absent": "ausente"}


def apply(measures, leg, stats):
    L = {l["lid"]: l for l in leg}
    files = []
    files.append(write("medidas.csv",
        ["id", "medida", "tipo", "cuerpo", "radicada", "titulo", "estado", "estado_detalle", "temas", "accion",
         "autores", "coautores", "comisiones", "leyes_citadas", "municipios", "ultima_accion", "fecha_ultima_accion",
         "dias_hasta_ley", "fuente_sutra"],
        ([m["id"], m["ref"], m["type"], m["chamber"] or "", m["filed"], m["title"], m["status"], m["status_label"],
          J(m["topics"]), m["action"],
          J(a["name"] for a in m["authors"] if a["role"] == "author"), J(a["name"] for a in m["authors"] if a["role"] == "coauthor"),
          J(m["committees"]), J(m["laws_referenced"]), J(m["municipios"]),
          (m["last_action"] or {}).get("name", ""), (m["last_action"] or {}).get("date", ""), m.get("days_to_law") or "", m["url"]]
         for m in measures)))

    def votes(chamber):  # one file per chamber keeps each under the host's per-file size limit
        for m in measures:
            for e in m["events"]:
                r = e.get("roll")
                if not r or r["chamber"] != chamber:
                    continue
                for lid, v in r["votes"].items():
                    l = L.get(lid, {})
                    yield [m["ref"], e["date"], e["name"], lid, l.get("name", ""), l.get("party", ""), VOTE.get(v, v)]
    for ch, fn in (("Cámara", "votos_individuales_camara.csv"), ("Senado", "votos_individuales_senado.csv")):
        files.append(write(fn, ["medida", "fecha", "evento", "id_legislador", "legislador", "partido", "voto"], votes(ch)))

    files.append(write("votaciones.csv",
        ["medida", "id_medida", "evento", "fecha", "a_favor", "en_contra", "abstenidos", "ausentes", "votos_individuales_verificados", "hoja_de_votacion"],
        ([m["ref"], m["id"], e["name"], e["date"], e["votes"]["yes"], e["votes"]["no"], e["votes"]["abstain"], e["votes"]["absent"],
          "si" if e.get("roll") else "no", (e.get("docs") or [""])[0]]
         for m in measures for e in m["events"] if e.get("votes"))))

    files.append(write("legisladores.csv",
        ["id", "nombre", "partido", "cuerpo", "cargo", "distrito", "autor", "coautor", "aprobadas", "leyes",
         "votaciones", "asistencia", "votos_en_contra"],
        ([l["lid"], l["name"], l["party"] or "", l["chamber"], l.get("position") or "", (l.get("district") or {}).get("label", ""),
          l["authored"], l["coauthored"], l["passed"], l["laws"],
          (l.get("voting") or {}).get("rollcalls", ""), (l.get("voting") or {}).get("attendance", ""), (l.get("voting") or {}).get("no", "")]
         for l in leg if not l.get("group"))))

    laws = json.loads((WEB / "laws.json").read_text())
    files.append(write("leyes_citadas.csv",
        ["ley", "nombre", "medidas_que_la_citan", "aprobadas", "convertidas_en_ley", "temas"],
        ([x["key"], x["name"] or "", x["n"], x["passed"], x["became_law"], J(x["topics"])] for x in laws)))

    mun = json.loads((WEB / "municipios.json").read_text())
    files.append(write("municipios.csv",
        ["municipio", "poblacion", "pobreza", "ingreso_mediano", "medidas_que_lo_nombran", "por_10mil_habitantes", "aprobadas",
         "distrito_representativo", "distrito_senatorial"],
        ([x["name"], x["pop"], x["poverty"], x["income"], x["n"], x["per10k"], x["passed"], J(f"{h['n']}{' (parte)' if h['part'] else ''}" for h in x["house"]), J(x["senate"])] for x in mun)))

    com = json.loads((WEB / "committees.json").read_text())
    files.append(write("comisiones.csv",
        ["comision", "cuerpo", "referidos", "informe_a_favor", "no_recomendadas", "relevadas", "sin_informe_propio", "esperando",
         "esperando_mas_de_180_dias", "mediana_dias_hasta_informe"],
        ([c["name"], c["chamber"], c["referred"], c["reported"], c["unfavorable"], c["relieved"], c["no_report"], c["open"],
          c["open_over_180"], c["median_days"] if c["median_days"] is not None else ""] for c in com)))

    bud = json.loads((WEB / "budget.json").read_text())
    files.append(write("presupuesto_agencias.csv",
        ["anio_fiscal", "medida", "sector", "agencia", "parte_de", "asignado", "anio_anterior", "fuente"],
        ([y["label"], y["approved"]["ref"], s["name"], a["name"], a.get("parent", ""), a["total"], a.get("prev", ""), y["approved"]["source"]]
         for y in bud if y["approved"] and y["approved"].get("sectors") for s in y["approved"]["sectors"] for a in s["agencies"])))

    stats["downloads"] = {"updated": stats.get("updated"), "files": files}
    return files


if __name__ == "__main__":
    ms = json.loads((WEB / "measures.json").read_text())
    lg = json.loads((WEB / "legislators.json").read_text())
    for f in apply(ms, lg, {}):
        print(f)
