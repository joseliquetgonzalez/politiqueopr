"use client";

import { useState } from "react";
import Link from "next/link";
import { fmtMonth, num } from "@/lib/labels";

/* ---------- shared tooltip ---------- */
function Tip({ x, y, children }: { x: string | number; y: number; children: React.ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-lg whitespace-nowrap"
      style={{ left: x, top: y - 8 }}
    >
      {children}
    </div>
  );
}

/* ---------- horizontal bar list ---------- */
export type BarRow = { label: string; value: number; href?: string; color?: string; note?: string; sub?: number; display?: string };

export function BarList({ rows, max, unit = "", subLabel }: { rows: BarRow[]; max?: number; unit?: string; subLabel?: string }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => {
        const w = (100 * r.value) / m;
        const sw = r.sub != null ? (100 * r.sub) / m : 0;
        const label = r.href ? (
          <Link href={r.href} className="hover:underline">{r.label}</Link>
        ) : (
          r.label
        );
        return (
          <li key={r.label} className="group grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-2 text-sm sm:grid-cols-[minmax(0,13rem)_1fr] sm:gap-3" title={r.note}>
            <span className="truncate text-zinc-700">{label}</span>
            <span className="flex items-center gap-2">
              <span className="relative h-3.5 flex-1">
                <span
                  className="absolute inset-y-0 left-0 rounded-r-[4px] transition-opacity group-hover:opacity-80"
                  style={{ width: `${w}%`, background: r.color ?? "#84b9f3" }}
                />
                {r.sub != null && (
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px]"
                    style={{ width: `${sw}%`, background: "#1757ac" }}
                    aria-label={`${subLabel}: ${r.sub}`}
                  />
                )}
              </span>
              <span className="w-16 shrink-0 text-right tabular-nums text-zinc-600 sm:w-24">
                {r.display ?? <>{num(r.value)}{unit}</>}
                {r.sub != null && <span className="text-zinc-400"> · {num(r.sub)}</span>}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- monthly columns (single series) ---------- */
export function MonthColumns({
  data, color = "#257de0", height = 160, label, padLeft = 34,
}: { data: { month: string; value: number }[]; color?: string; height?: number; label: string; padLeft?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = niceMax(max);
  const W = 640, H = height, padL = padLeft, padB = 22, padT = 8;
  const bw = (W - padL) / data.length;
  const barW = Math.min(18, bw - 2);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  const ticks = [0, nice / 2, nice];
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#e5e5e5" strokeWidth={1} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" className="fill-zinc-500 text-[10px]">{num(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * bw + (bw - barW) / 2;
          const top = y(d.value);
          const h = y(0) - top;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} fill="transparent" />
              {h > 0 && <path d={roundTop(x, top, barW, h)} fill={color} opacity={hover === null || hover === i ? 1 : 0.45} />}
              {(i % Math.ceil(data.length / 12) === 0 || i === data.length - 1) && (
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" className="fill-zinc-500 text-[10px]">{fmtMonth(d.month)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tip x={`${((padL + hover * bw + bw / 2) / W) * 100}%`} y={0}>
          <b>{fmtMonth(data[hover].month)}</b> · {num(data[hover].value)} {label.toLowerCase()}
        </Tip>
      )}
    </div>
  );
}

function roundTop(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}
function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/* ---------- segmented bar (one whole, split into parts) ---------- */
export function SegmentedBar({ parts, total }: { parts: { label: string; value: number; color: string }[]; total?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const t = total ?? parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="relative flex h-4 w-full gap-[2px]" onMouseLeave={() => setHover(null)}>
        {parts.filter((p) => p.value > 0).map((p, i) => (
          <div
            key={p.label}
            className="relative h-full first:rounded-l-[4px] last:rounded-r-[4px]"
            style={{ width: `${(100 * p.value) / t}%`, background: p.color, opacity: hover === null || hover === i ? 1 : 0.5 }}
            onMouseEnter={() => setHover(i)}
          >
            {hover === i && (
              <Tip x={"50%"} y={0}>
                <b>{p.label}</b> · {num(p.value)} ({((100 * p.value) / t).toFixed(1)}%)
              </Tip>
            )}
          </div>
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
        {parts.filter((p) => p.value > 0).map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            {p.label} <span className="tabular-nums text-zinc-400">{num(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- heatmap: topic × month (sequential blue) ---------- */
const SEQ = ["#f4f4f5", "#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];
export function Heatmap({ rows, cols, get }: { rows: string[]; cols: string[]; get: Record<string, Record<string, number>> }) {
  const [hover, setHover] = useState<{ r: string; c: string } | null>(null);
  let max = 1;
  for (const c of cols) for (const r of rows) max = Math.max(max, get[c]?.[r] ?? 0);
  const step = (v: number) => (v === 0 ? SEQ[0] : SEQ[Math.min(SEQ.length - 1, 1 + Math.floor((v / max) * (SEQ.length - 1.01)))]);
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-[2px] text-xs">
        <thead>
          <tr>
            <th />
            {cols.map((c, i) => (
              <th key={c} className="px-0.5 font-normal text-zinc-500">{i % 3 === 0 ? fmtMonth(c) : ""}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th className="whitespace-nowrap pr-2 text-left font-normal text-zinc-700">{r}</th>
              {cols.map((c) => {
                const v = get[c]?.[r] ?? 0;
                const on = hover?.r === r && hover?.c === c;
                return (
                  <td
                    key={c}
                    className="relative h-5 w-5 min-w-5 rounded-[3px]"
                    style={{ background: step(v), outline: on ? "2px solid #191919" : undefined }}
                    onMouseEnter={() => setHover({ r, c })}
                    onMouseLeave={() => setHover(null)}
                  >
                    {on && <Tip x={"50%"} y={0}><b>{r}</b> · {fmtMonth(c)}: {v} medidas</Tip>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
        Menos {SEQ.map((s) => <span key={s} className="inline-block h-3 w-4 rounded-sm" style={{ background: s }} />)} Más
      </div>
    </div>
  );
}
