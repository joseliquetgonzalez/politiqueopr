"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { partyColor, partyShort } from "@/lib/labels";

export type LegRow = {
  slug: string; name: string; party: string; position: string; chamber: string;
  authored: number; coauthored: number; total: number; laws: number; passed: number; pass_rate: number;
  n_collaborators: number; cross_party: number; bills: number; ceremonial: number; investigations: number;
  attendance: number; votes_no: number; dissent: number;
};

const COLS: [keyof LegRow, string, string][] = [
  ["authored", "Autor", "Medidas radicadas como autor"],
  ["coauthored", "Coautor", "Medidas a las que se unió como coautor"],
  ["bills", "Proyectos de ley", "Proyectos de ley (PC/PS) como autor o coautor"],
  ["laws", "Leyes", "Medidas convertidas en ley en las que participó"],
  ["pass_rate", "% aprobadas", "Medidas aprobadas (ley, res. conjunta o resolución) / total"],
  ["investigations", "Investigaciones", "Resoluciones que ordenan investigaciones"],
  ["ceremonial", "Felicitaciones", "Medidas de felicitación o reconocimiento"],
  ["attendance", "Asistencia", "% de votaciones nominales verificadas en que estuvo presente"],
  ["votes_no", "Votos en contra", "Votos en contra en votaciones nominales verificadas"],
  ["dissent", "Contra su partido", "Votos distintos a la mayoría de su partido"],
  ["n_collaborators", "Colaboradores", "Legisladores distintos con quienes firmó medidas"],
  ["cross_party", "Con otros partidos", "Co-firmas con legisladores de otro partido"],
];

export default function Table({ rows }: { rows: LegRow[] }) {
  const sp = useSearchParams();
  const [sort, setSort] = useState<keyof LegRow>((sp.get("sort") as keyof LegRow) || "authored");
  const [chamber, setChamber] = useState("");
  const [party, setParty] = useState("");
  const list = rows
    .filter((r) => (!chamber || r.chamber === chamber) && (!party || r.party === party))
    .sort((a, b) => (b[sort] as number) - (a[sort] as number));
  const sel = "rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm";
  return (
    <div>
      <div className="mb-3 flex gap-2">
        <select className={sel} value={chamber} onChange={(e) => setChamber(e.target.value)}>
          <option value="">Ambos cuerpos</option><option>Cámara</option><option>Senado</option>
        </select>
        <select className={sel} value={party} onChange={(e) => setParty(e.target.value)}>
          <option value="">Todos los partidos</option>
          {["PNP", "PPD", "PIP", "PD", "I"].map((p) => <option key={p} value={p}>{partyShort(p)}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
            <tr>
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Legislador</th>
              {COLS.map(([k, label, tip]) => (
                <th key={k} title={tip} className="cursor-pointer whitespace-nowrap px-3 py-2 text-right hover:text-zinc-900" onClick={() => setSort(k)}>
                  {label} {sort === k ? "↓" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {list.map((r, i) => (
              <tr key={r.slug} className="hover:bg-zinc-50">
                <td className="px-3 py-2 text-zinc-400 tabular-nums">{i + 1}</td>
                <td className="px-3 py-2">
                  <Link href={`/legisladores/${r.slug}`} className="font-medium hover:underline">{r.name}</Link>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <span className="h-2 w-2 rounded-full" style={{ background: partyColor(r.party) }} />
                    {partyShort(r.party)} · {r.position || r.chamber}
                  </div>
                </td>
                {COLS.map(([k]) => (
                  <td key={k} className={`px-3 py-2 text-right tabular-nums ${sort === k ? "font-semibold" : "text-zinc-700"}`}>
                    {k === "pass_rate" || k === "attendance" ? `${((r[k] as number) * 100).toFixed(0)}%` : (r[k] as number).toLocaleString("es-PR")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
