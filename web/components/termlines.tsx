"use client";

import { useState } from "react";

type Series = { term: string; values: number[]; color: string; current?: boolean };
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Cumulative count by month of term, one line per cuatrienio. */
export default function TermLines({ metrics }: { metrics: { key: string; label: string; series: Series[] }[] }) {
  const [mi, setMi] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const m = metrics[mi];
  const cum = m.series.map((s) => ({ ...s, c: s.values.reduce<number[]>((a, v) => (a.push((a.at(-1) ?? 0) + v), a), []) }));
  const N = 48;
  const max = Math.max(1, ...cum.flatMap((s) => s.c));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((k) => k * step).find((v) => v >= max) ?? max;
  const W = 1000, H = 300, L = 44, R = 90, T = 12, B = 30;
  const x = (i: number) => L + ((W - L - R) * i) / (N - 1);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const ticks = [0, top / 4, top / 2, (3 * top) / 4, top];
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {metrics.map((mm, i) => (
          <button key={mm.key} onClick={() => setMi(i)}
            className={`rounded-full border px-3 py-1 text-sm ${i === mi ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 hover:bg-zinc-50"}`}>
            {mm.label}
          </button>
        ))}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${m.label} acumuladas por mes del cuatrienio`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            setHover(Math.max(0, Math.min(N - 1, Math.round(((px - L) / (W - L - R)) * (N - 1)))));
          }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e5e5e5" />
              <text x={L - 6} y={y(t) + 4} textAnchor="end" className="fill-zinc-500 text-[11px]">{t.toLocaleString("es-PR")}</text>
            </g>
          ))}
          {[0, 12, 24, 36].map((i) => (
            <text key={i} x={x(i)} y={H - 8} textAnchor="start" className="fill-zinc-500 text-[11px]">Año {i / 12 + 1}</text>
          ))}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#a1a1aa" strokeDasharray="3 3" />}
          {cum.map((s) => (
            <g key={s.term}>
              <polyline fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round"
                points={s.c.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
              <circle cx={x(s.c.length - 1)} cy={y(s.c.at(-1) ?? 0)} r={4} fill={s.color} stroke="#fff" strokeWidth={2} />
              <text x={x(s.c.length - 1) + 8} y={y(s.c.at(-1) ?? 0) + 4} className="text-[11px] font-medium" fill="#3f3f46">
                {s.term}{s.current ? " (hoy)" : ""}
              </text>
              {hover != null && hover < s.c.length && <circle cx={x(hover)} cy={y(s.c[hover])} r={4} fill={s.color} stroke="#fff" strokeWidth={2} />}
            </g>
          ))}
        </svg>
        {hover != null && (
          <div className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
            style={{ left: `${(x(hover) / W) * 100}%` }}>
            <div className="font-semibold">Mes {hover + 1} del cuatrienio</div>
            {cum.map((s) => (
              <div key={s.term} className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                {s.term} ({MONTHS[hover % 12]} {Number(s.term.slice(0, 4)) + Math.floor(hover / 12)}): {hover < s.c.length ? s.c[hover].toLocaleString("es-PR") : "—"}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-zinc-600">
        {cum.map((s) => (
          <span key={s.term} className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: s.color }} />Cuatrienio {s.term}</span>
        ))}
      </div>
    </div>
  );
}
