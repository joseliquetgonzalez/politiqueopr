"use client";

import { useState } from "react";
import Link from "next/link";

export type ComRow = {
  slug: string; name: string; chamber: string; referred: number; reported: number; unfavorable: number;
  relieved: number; open: number; median_days: number | null; open_over_180: number;
};
type Key = "referred" | "reported" | "unfavorable" | "open" | "open_over_180" | "median_days" | "name";
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function ComTable({ rows }: { rows: ComRow[] }) {
  const [ch, setCh] = useState("");
  const [q, setQ] = useState("");
  const [key, setKey] = useState<Key>("referred");
  const [asc, setAsc] = useState(false);
  const list = rows
    .filter((r) => (!ch || r.chamber === ch) && norm(r.name).includes(norm(q)))
    .sort((a, b) => {
      const x = a[key] ?? -1, y = b[key] ?? -1;
      const c = typeof x === "string" ? x.localeCompare(y as string) : (x as number) - (y as number);
      return asc ? c : -c;
    });
  const th = (k: Key, label: string, title: string) => (
    <th className="py-2 pr-3 text-right" title={title}>
      <button onClick={() => (key === k ? setAsc(!asc) : (setKey(k), setAsc(false)))} className="hover:text-zinc-900">
        {label}{key === k ? (asc ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {["", "Cámara", "Senado"].map((c) => (
          <button key={c} onClick={() => setCh(c)}
            className={`rounded-full border px-3 py-1 text-sm ${ch === c ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 hover:bg-zinc-50"}`}>
            {c || "Ambas cámaras"}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar comisión…"
          className="min-w-48 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-xs text-zinc-500">
            <tr>
              <th className="py-2 pr-3 text-left">Comisión</th>
              {th("referred", "Recibidas", "Medidas referidas a la comisión")}
              {th("reported", "Con informe", "Informes que recomiendan aprobar (o informes finales de investigaciones)")}
              {th("unfavorable", "No recomendadas", "Informes que no recomiendan aprobar")}
              {th("median_days", "Días típicos", "Mediana de días entre el referido y el informe")}
              {th("open", "Esperando", "Medidas que siguen en la comisión, sin informe")}
              {th("open_over_180", "Más de 6 meses", "De las que esperan, cuántas llevan más de 180 días")}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {list.map((r) => (
              <tr key={r.slug} className="hover:bg-zinc-50">
                <td className="py-2 pr-3">
                  <Link href={`/comisiones/${r.slug}`} className="text-zinc-900 hover:underline">{r.name.replace(/^Comisión (de |del |para )?/, "")}</Link>
                  <div className="text-xs text-zinc-500">{r.chamber}</div>
                </td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.referred}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.reported}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.unfavorable}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.median_days ?? "—"}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.open}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.open_over_180}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
