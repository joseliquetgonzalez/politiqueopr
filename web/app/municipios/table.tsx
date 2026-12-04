"use client";

import { useState } from "react";

export type MuniRow = {
  slug: string; name: string; pop: number; poverty: number; income: number; n: number; per10k: number;
  ley: number; investigacion: number; reconocimiento: number; passed: number;
};

const COLS: [keyof MuniRow, string, string][] = [
  ["n", "Medidas", "Medidas cuyo título menciona el municipio"],
  ["per10k", "Por 10 mil hab.", "Medidas por cada 10,000 habitantes"],
  ["ley", "Proyectos de ley", "Proyectos de ley y resoluciones conjuntas (tienen fuerza de ley)"],
  ["investigacion", "Investigaciones", "Resoluciones que ordenan investigaciones"],
  ["reconocimiento", "Reconocimientos", "Felicitaciones y reconocimientos"],
  ["passed", "Aprobadas", "Convertidas en ley, resolución conjunta o resolución aprobada"],
  ["pop", "Población", "ACS 2019–2023"],
  ["poverty", "Pobreza", "% de personas bajo el nivel de pobreza (ACS 2019–2023)"],
  ["income", "Ingreso mediano", "Ingreso mediano del hogar, dólares de 2023 (ACS 2019–2023)"],
];

export default function MuniTable({ rows }: { rows: MuniRow[] }) {
  const [sort, setSort] = useState<keyof MuniRow>("n");
  const [asc, setAsc] = useState(false);
  const list = [...rows].sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name) * (asc ? 1 : -1) : ((a[sort] as number) - (b[sort] as number)) * (asc ? 1 : -1));
  const click = (k: keyof MuniRow) => { if (k === sort) setAsc(!asc); else { setSort(k); setAsc(k === "name"); } };
  const fmt = (k: keyof MuniRow, v: number) =>
    k === "poverty" ? `${(v * 100).toFixed(0)}%` : k === "income" ? `$${v.toLocaleString("es-PR")}` : k === "per10k" ? v.toFixed(1) : v.toLocaleString("es-PR");
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="w-full text-sm">
        <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
          <tr>
            <th className="cursor-pointer px-3 py-2 hover:text-zinc-900" onClick={() => click("name")}>Municipio {sort === "name" ? (asc ? "↑" : "↓") : ""}</th>
            {COLS.map(([k, label, tip]) => (
              <th key={k} title={tip} className="cursor-pointer whitespace-nowrap px-3 py-2 text-right hover:text-zinc-900" onClick={() => click(k)}>
                {label} {sort === k ? (asc ? "↑" : "↓") : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {list.map((r) => (
            <tr key={r.slug} className="hover:bg-zinc-50">
              <td className="px-3 py-2"><a href={`/municipios/${r.slug}`} className="font-medium hover:underline">{r.name}</a></td>
              {COLS.map(([k]) => (
                <td key={k} className={`px-3 py-2 text-right tabular-nums ${sort === k ? "font-semibold" : "text-zinc-700"}`}>{fmt(k, r[k] as number)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
