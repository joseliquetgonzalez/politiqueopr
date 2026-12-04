"use client";

import { useState } from "react";
import { fmtNum, type Fmt } from "@/components/prmap";

function nice(lo: number, hi: number, n = 5) {
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

export type Pt = { id: string; label: string; x: number; y: number; href?: string; lines?: string[] };

/** Plain scatter plot: one series, hover tooltip, labels on the most extreme points only. */
export function Scatter({
  points, xLabel, yLabel, xFmt, yFmt, labelTop = 6, height = 320,
}: {
  points: Pt[]; xLabel: string; yLabel: string; xFmt: Fmt; yFmt: Fmt; labelTop?: number; height?: number;
}) {
  const fx = (v: number) => fmtNum(xFmt, v), fy = (v: number) => fmtNum(yFmt, v);
  const [h, setH] = useState<string | null>(null);
  const W = 720, H = height, P = { l: 48, r: 16, t: 28, b: 40 };
  const xs = points.map((p) => p.x), ys = [...points.map((p) => p.y)].sort((a, b) => a - b);
  // Cap the axis so one or two extreme values don't flatten everything else; those are drawn at the top edge.
  const cap = ys.length > 10 ? ys[ys.length - 3] * 1.15 : ys[ys.length - 1] * 1.05;
  const xr = nice(Math.min(...xs), Math.max(...xs));
  const x0 = Math.min(Math.min(...xs), xr[0]), x1 = Math.max(...xs);
  const yt = nice(0, cap), y1 = Math.max(cap, yt[yt.length - 1]);
  const sx = (v: number) => P.l + ((v - x0) / (x1 - x0 || 1)) * (W - P.l - P.r);
  const sy = (v: number) => H - P.b - (Math.min(v, y1) / (y1 || 1)) * (H - P.t - P.b);
  const over = points.filter((p) => p.y > y1);
  const xt = xr;
  const labeled = new Set([...points].sort((a, b) => b.y - a.y).slice(0, labelTop).map((p) => p.id));
  const hp = points.find((p) => p.id === h);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${yLabel} según ${xLabel}`}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={sy(v)} y2={sy(v)} stroke="#e4e4e7" />
            <text x={P.l - 6} y={sy(v) + 4} textAnchor="end" fontSize="13" fill="#71717a">{fy(v)}</text>
          </g>
        ))}
        {xt.map((v) => (
          <text key={v} x={sx(v)} y={H - P.b + 16} textAnchor="middle" fontSize="13" fill="#71717a">{fx(v)}</text>
        ))}
        <text x={(P.l + W - P.r) / 2} y={H - 6} textAnchor="middle" fontSize="13" fill="#52525b">{xLabel}</text>
        {points.map((p) => (
          <a key={p.id} href={p.href}>
            <circle cx={sx(p.x)} cy={sy(p.y)} r={h === p.id ? 7 : 5} fill="#257de0" fillOpacity={0.75} stroke="#fff" strokeWidth={2}
              onMouseEnter={() => setH(p.id)} onMouseLeave={() => setH(null)} />
            <circle cx={sx(p.x)} cy={sy(p.y)} r={12} fill="transparent" onMouseEnter={() => setH(p.id)} onMouseLeave={() => setH(null)} />
            {labeled.has(p.id) && p.y <= y1 && <text x={sx(p.x) + 8} y={sy(p.y) + 4} fontSize="13" fill="#3f3f46" pointerEvents="none">{p.label}</text>}
          </a>
        ))}
        {over.map((p) => (
          <text key={p.id} x={sx(p.x) + 9} y={sy(p.y) + 4} fontSize="13" fill="#3f3f46" pointerEvents="none">{p.label}: {fy(p.y)} ↑ (fuera de escala)</text>
        ))}
        <text x={4} y={14} fontSize="13" fill="#71717a">{yLabel}</text>
      </svg>
      {hp && (
        <div className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-lg"
          style={{ left: `${(sx(hp.x) / W) * 100}%`, top: `calc(${(sy(hp.y) / H) * 100}% - 10px)` }}>
          <div className="font-semibold">{hp.label}</div>
          <div>{xLabel}: {fx(hp.x)}</div>
          <div>{yLabel}: {fy(hp.y)}</div>
          {(hp.lines ?? []).map((l) => <div key={l} className="text-zinc-300">{l}</div>)}
        </div>
      )}
    </div>
  );
}
