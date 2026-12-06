"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { partyColor, partyShort } from "@/lib/labels";

type Node = { lid: string; name: string; party: string; slug: string; chamber: string; total: number };
type Edge = { a: string; b: string; w: number; cross: boolean };

const ORDER = ["PNP", "PD", "I", "PIP", "PPD"];

export default function Network({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const [minW, setMinW] = useState(5);
  const [crossOnly, setCrossOnly] = useState(false);
  const router = useRouter();
  const S = 720, C = S / 2, R = 270;

  const pos = useMemo(() => {
    const sorted = [...nodes].sort(
      (a, b) => ORDER.indexOf(a.party) - ORDER.indexOf(b.party) || a.chamber.localeCompare(b.chamber) || b.total - a.total,
    );
    const p: Record<string, { x: number; y: number; ang: number; n: Node }> = {};
    sorted.forEach((n, i) => {
      const ang = (2 * Math.PI * i) / sorted.length - Math.PI / 2;
      p[n.lid] = { x: C + R * Math.cos(ang), y: C + R * Math.sin(ang), ang, n };
    });
    return p;
  }, [nodes, C]);

  const shown = edges.filter((e) => e.w >= minW && (!crossOnly || e.cross) && pos[e.a] && pos[e.b]);
  const maxW = Math.max(1, ...shown.map((e) => e.w));
  const maxT = Math.max(...nodes.map((n) => n.total));
  const neighbors = new Set(hover ? shown.filter((e) => e.a === hover || e.b === hover).flatMap((e) => [e.a, e.b]) : []);
  // the side list ignores the slider, so people with only small collaborations still show who they work with
  const hoverEdges = hover ? edges.filter((e) => (e.a === hover || e.b === hover) && (!crossOnly || e.cross) && pos[e.a] && pos[e.b]).sort((a, b) => b.w - a.w) : [];

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            Mínimo de medidas en común
            <input type="range" min={1} max={30} value={minW} onChange={(e) => setMinW(+e.target.value)} />
            <span className="w-6 tabular-nums">{minW}</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={crossOnly} onChange={(e) => setCrossOnly(e.target.checked)} />
            Solo entre partidos distintos
          </label>
          <span className="text-zinc-500">{shown.length} conexiones</span>
        </div>
        <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto w-full max-w-[720px]" role="img" aria-label="Red de coautoría entre legisladores">
          {shown.map((e) => {
            const A = pos[e.a], B = pos[e.b];
            const active = !hover || e.a === hover || e.b === hover;
            return (
              <path
                key={e.a + e.b}
                d={`M${A.x},${A.y} Q${C},${C} ${B.x},${B.y}`}
                fill="none"
                stroke={e.cross ? "#6a4ce2" : partyColor(A.n.party)}
                strokeWidth={0.5 + (3 * e.w) / maxW}
                opacity={active ? (hover ? 0.85 : 0.25) : 0.04}
              />
            );
          })}
          {Object.values(pos).map(({ x, y, ang, n }) => {
            const dim = hover && hover !== n.lid && !neighbors.has(n.lid);
            const r = 3 + 6 * Math.sqrt(n.total / maxT);
            const deg = (ang * 180) / Math.PI;
            const flip = deg > 90 && deg < 270;
            return (
              <g
                key={n.lid}
                onMouseEnter={() => setHover(n.lid)}
                onMouseLeave={() => setHover(null)}
                onClick={() => router.push(`/legisladores/${n.slug}`)}
                className="cursor-pointer"
                opacity={dim ? 0.25 : 1}
              >
                <circle cx={x} cy={y} r={r + 6} fill="transparent" />
                <circle cx={x} cy={y} r={r} fill={partyColor(n.party)} stroke="#fff" strokeWidth={2} />
                <text
                  x={C + (R + 14) * Math.cos(ang)}
                  y={C + (R + 14) * Math.sin(ang)}
                  transform={`rotate(${flip ? deg + 180 : deg} ${C + (R + 14) * Math.cos(ang)} ${C + (R + 14) * Math.sin(ang)})`}
                  textAnchor={flip ? "end" : "start"}
                  dominantBaseline="middle"
                  className={`text-[9px] ${hover === n.lid ? "fill-zinc-950 font-semibold" : "fill-zinc-600"}`}
                >
                  {n.name.split(" ").slice(0, 2).join(" ")}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="flex flex-wrap justify-center gap-4 text-xs text-zinc-600">
          {ORDER.map((p) => (
            <span key={p} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: partyColor(p) }} />{partyShort(p)}</span>
          ))}
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: "#6a4ce2" }} />Conexión entre partidos</span>
        </div>
      </div>
      <aside className="text-sm">
        {hover ? (
          <div>
            <div className="font-semibold">{pos[hover].n.name}</div>
            <div className="mb-2 text-xs text-zinc-500">{partyShort(pos[hover].n.party)} · {pos[hover].n.chamber}</div>
            <div className="mb-1 text-xs text-zinc-500">Con quién firma más medidas (todas las conexiones):</div>
            <ul className="space-y-1">
              {hoverEdges.slice(0, 15).map((e) => {
                const o = pos[e.a === hover ? e.b : e.a].n;
                return (
                  <li key={o.lid} className="flex justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: partyColor(o.party) }} />{o.name}</span>
                    <span className="tabular-nums text-zinc-500">{e.w}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-zinc-500">
            Pase el cursor sobre un legislador para ver con quién firma medidas. El grosor de cada línea es el número de
            medidas que firmaron juntos (como autor o coautor). Haga clic para ver su perfil.
          </p>
        )}
      </aside>
    </div>
  );
}
