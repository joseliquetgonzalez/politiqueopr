"use client";

import { useState } from "react";

export type AgencyRow = { name: string; sector: string; parent?: string; total: number; prev?: number };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const m = (n: number) =>
  Math.abs(n) < 1e5 ? `$${Math.round(n / 1e3).toLocaleString("es-PR")}K` : `$${(n / 1e6).toLocaleString("es-PR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M`;

type Key = "total" | "change" | "pct" | "name";

export default function AgencyTable({ rows, total, compareTo }: { rows: AgencyRow[]; total: number; compareTo?: string }) {
  const [q, setQ] = useState("");
  const [key, setKey] = useState<Key>("total");
  const [asc, setAsc] = useState(false);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const val = (r: AgencyRow): number | string =>
    key === "name" ? norm(r.name)
    : key === "total" ? r.total
    : r.prev == null ? -Infinity
    : key === "change" ? r.total - r.prev
    : r.prev ? (r.total - r.prev) / r.prev : -Infinity;
  const list = rows
    .filter((r) => words.every((w) => norm(`${r.name} ${r.sector} ${r.parent ?? ""}`).includes(w)))
    .sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === "string" ? x.localeCompare(y as string) : (x as number) - (y as number);
      return asc ? c : -c;
    });
  const th = (k: Key, label: string, right = true, title?: string) => (
    <th className={`py-2 pr-3 ${right ? "text-right" : "text-left"}`} title={title}>
      <button onClick={() => (key === k ? setAsc(!asc) : (setKey(k), setAsc(k === "name")))} className="hover:text-zinc-900">
        {label}{key === k ? (asc ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar agencia o sector (Policía, Educación, Salud)…"
        className="mb-3 w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm" />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-xs text-zinc-500">
            <tr>
              {th("name", "Agencia", false)}
              {th("total", "Asignado")}
              <th className="py-2 pr-3 text-right" title="Parte del total del Fondo General">% del total</th>
              {compareTo && th("change", `Cambio vs ${compareTo}`, true, "Diferencia en dólares contra el presupuesto del año anterior")}
              {compareTo && th("pct", "Cambio %")}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {list.map((r) => {
              const d = r.prev != null ? r.total - r.prev : null;
              return (
                <tr key={r.sector + r.name} className="hover:bg-zinc-50">
                  <td className="py-2 pr-3">
                    <div className="text-zinc-900">{r.name}</div>
                    <div className="text-xs text-zinc-500">{r.sector}{r.parent && r.parent !== r.sector ? ` · parte de ${r.parent}` : ""}</div>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{m(r.total)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-500">{((100 * r.total) / total).toFixed(1)}%</td>
                  {compareTo && (
                    <td className="py-2 pr-3 text-right tabular-nums text-zinc-700">
                      {d == null ? <span className="text-zinc-400" title="Sin partida con el mismo nombre el año anterior">—</span> : d === 0 ? <span className="text-zinc-400">sin cambio</span> : `${d > 0 ? "+" : "−"}${m(Math.abs(d))}`}
                    </td>
                  )}
                  {compareTo && (
                    <td className="py-2 pr-3 text-right tabular-nums text-zinc-500">
                      {d == null || !r.prev || d === 0 ? "—" : `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs((100 * d) / r.prev).toFixed(1)}%`}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 && <p className="mt-2 text-sm text-zinc-500">Ninguna agencia coincide.</p>}
      </div>
    </div>
  );
}
