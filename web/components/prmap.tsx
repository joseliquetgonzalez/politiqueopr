"use client";

import { useMemo, useState } from "react";
import { SEQ } from "@/lib/labels";

export type Shape = { name: string; slug: string; path: string; c: [number, number] };
export type Fmt = "int" | "dec1" | "pct";
export const fmtNum = (f: Fmt, v: number) =>
  f === "pct" ? `${(v * 100).toFixed(0)}%` : f === "dec1" ? v.toFixed(1) : Math.round(v).toLocaleString("es-PR");
export type MapMetric = { key: string; label: string; values: Record<string, number>; fmt: Fmt; breaks?: number[] };

/** Quantile breaks so every color step holds a similar number of municipios. */
function breaks(vals: number[], k: number) {
  const s = [...vals].sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < k; i++) out.push(s[Math.floor((i * s.length) / k)]);
  return [...new Set(out)];
}

/**
 * Choropleth of the 78 municipios. With `highlight`, only those municipios are colored (district view);
 * `partial` marks municipios only partly inside the district (hatched).
 */
export function PRMap({
  viewBox, shapes, metrics, highlight, partial, tip, height,
}: {
  viewBox: [number, number];
  shapes: Shape[];
  metrics?: MapMetric[];
  highlight?: string[];
  partial?: string[];
  tip?: Record<string, string[]>;
  height?: number;
}) {
  const [mi, setMi] = useState(0);
  const [hover, setHover] = useState<{ slug: string; x: number; y: number } | null>(null);
  const metric = metrics?.[mi];
  const steps = SEQ.slice(1, 7);
  const br = useMemo(() => (metric ? metric.breaks ?? breaks(Object.values(metric.values), steps.length) : []), [metric, steps.length]);
  const color = (slug: string) => {
    if (highlight) return highlight.includes(slug) ? "#257de0" : "#e4e4e7";
    if (!metric) return "#e4e4e7";
    const v = metric.values[slug] ?? 0;
    let i = 0;
    while (i < br.length && v >= br[i]) i++;
    return steps[Math.min(i, steps.length - 1)];
  };
  const hs = hover ? shapes.find((s) => s.slug === hover.slug) : null;

  return (
    <div>
      {metrics && metrics.length > 1 && (
        <div className="mb-3 inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 text-sm" role="tablist">
          {metrics.map((m, i) => (
            <button key={m.key} role="tab" aria-selected={i === mi} onClick={() => setMi(i)}
              className={`rounded px-3 py-1 ${i === mi ? "bg-white font-medium shadow-sm" : "text-zinc-600 hover:text-zinc-900"}`}>
              {m.label}
            </button>
          ))}
        </div>
      )}
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${viewBox[0]} ${viewBox[1]}`} className="h-auto w-full" style={height ? { maxHeight: height } : undefined}
          role="img" aria-label="Mapa de los municipios de Puerto Rico">
          <defs>
            <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="#9dc8f7" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" strokeWidth="2.5" />
            </pattern>
          </defs>
          {shapes.map((s) => (
            <a key={s.slug} href={`/municipios/${s.slug}`} aria-label={s.name}>
              <path
                d={s.path}
                fill={partial?.includes(s.slug) ? "url(#hatch)" : color(s.slug)}
                stroke={hover?.slug === s.slug ? "#18181b" : "#ffffff"}
                strokeWidth={hover?.slug === s.slug ? 2 : 1}
                onMouseMove={(e) => {
                  const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                  setHover({ slug: s.slug, x: e.clientX - r.left, y: e.clientY - r.top });
                }}
              />
            </a>
          ))}
          {hs && <path d={hs.path} fill="none" stroke="#18181b" strokeWidth={2} pointerEvents="none" />}
        </svg>
        {hover && hs && (
          <div className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-lg"
            style={{ left: hover.x, top: hover.y - 10 }}>
            <div className="font-semibold">{hs.name}</div>
            {metric && <div>{metric.label}: {fmtNum(metric.fmt, metric.values[hs.slug] ?? 0)}</div>}
            {(tip?.[hs.slug] ?? []).map((l) => <div key={l} className="text-zinc-300">{l}</div>)}
          </div>
        )}
      </div>
      {metric && br.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-zinc-600" aria-label="Leyenda">
          <span className="mr-1">{metric.label}:</span>
          {steps.slice(0, br.length + 1).map((c, i) => (
            <span key={c} className="inline-flex items-center gap-1 pr-2">
              <span className="h-3 w-5 rounded-sm" style={{ background: c }} />
              {i === 0 ? `menos de ${fmtNum(metric.fmt, br[0])}` : i === br.length ? `${fmtNum(metric.fmt, br[i - 1])} o más` : `${fmtNum(metric.fmt, br[i - 1])}–${fmtNum(metric.fmt, br[i]) }`}
            </span>
          ))}
        </div>
      )}
      {highlight && partial && (
        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-600">
          <span className="inline-flex items-center gap-1"><span className="h-3 w-5 rounded-sm bg-[#257de0]" />Completo en el distrito</span>
          {partial && partial.length > 0 && <span className="inline-flex items-center gap-1"><svg width="20" height="12"><rect width="20" height="12" fill="url(#hatch)" /></svg>Solo una parte</span>}
        </div>
      )}
    </div>
  );
}
