"use client";

import { useState } from "react";
import Link from "next/link";
import { usd } from "@/lib/contracts";

type Row = [string, string, number, number, number]; // slug, name, contracts, total, agencies
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Search every contractor (person or company) by name. Loads the index only when used. */
export default function ContractorSearch() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const onChange = (v: string) => {
    setQ(v);
    if (v.length >= 3 && !rows && !loading) {
      setLoading(true);
      fetch("/contratos/index.json").then((r) => r.json()).then((d) => setRows(d.rows)).finally(() => setLoading(false));
    }
  };
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hits = rows && q.length >= 3 ? rows.filter((r) => words.every((w) => norm(r[1]).includes(w))).slice(0, 25) : [];
  return (
    <div>
      <input value={q} onChange={(e) => onChange(e.target.value)} placeholder="Buscar contratista: persona o compañía (mínimo 3 letras)…"
        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm" />
      {loading && <p className="mt-2 text-sm text-zinc-500">Cargando lista de contratistas…</p>}
      {q.length >= 3 && rows && (
        <ul className="mt-2 divide-y divide-zinc-100">
          {hits.map((r) => (
            <li key={r[0]} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <Link href={`/contratos/contratista?c=${r[0]}`} className="min-w-0 truncate hover:underline">{r[1]}</Link>
              <span className="shrink-0 text-xs tabular-nums text-zinc-500">{r[2]} contrato{r[2] === 1 ? "" : "s"} · {r[4]} entidad{r[4] === 1 ? "" : "es"} · <b className="text-zinc-800">{usd(r[3])}</b></span>
            </li>
          ))}
          {hits.length === 0 && <li className="py-2 text-sm text-zinc-500">Ningún contratista coincide.</li>}
        </ul>
      )}
    </div>
  );
}
