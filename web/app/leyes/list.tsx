"use client";

import { useState } from "react";

export type LawRow = { key: string; name: string | null; n: number; passed: number; became_law: number; topic: string };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function LawList({ rows }: { rows: LawRow[] }) {
  const [q, setQ] = useState("");
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = rows.filter((r) => words.every((w) => norm(`ley ${r.key} ${r.name ?? ""} ${r.topic}`).includes(w)));
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar ley por número (60-2019) o nombre (Código Civil)…"
        className="mb-3 w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm" />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
            <tr>
              <th className="py-2 pr-3">Ley</th>
              <th className="py-2 pr-3 text-right" title="Medidas de este cuatrienio que la citan en su título">Medidas</th>
              <th className="py-2 pr-3 text-right" title="De esas, cuántas se convirtieron en ley">Ya son ley</th>
              <th className="py-2 text-left" title="Tema más común de las medidas que la citan">Tema más común</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {list.slice(0, 200).map((r) => (
              <tr key={r.key} className="hover:bg-zinc-50">
                <td className="py-2 pr-3">
                  <a href={`/leyes/${r.key}`} className="hover:underline">
                    <span className="font-mono text-xs font-semibold text-zinc-900">Ley {r.key}</span>
                    {r.name && <span className="ml-2 text-zinc-700">{r.name}</span>}
                  </a>
                </td>
                <td className="py-2 pr-3 text-right tabular-nums">{r.n}</td>
                <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">{r.became_law}</td>
                <td className="py-2 text-xs text-zinc-500">{r.topic}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length > 200 && <p className="mt-2 text-xs text-zinc-500">Mostrando 200 de {list.length}. Refine la búsqueda.</p>}
        {list.length === 0 && <p className="mt-2 text-sm text-zinc-500">Ninguna ley coincide.</p>}
      </div>
    </div>
  );
}
