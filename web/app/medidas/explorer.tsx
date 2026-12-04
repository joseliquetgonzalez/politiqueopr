"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { CODE_LABEL, STATUS, fmtDate, num, partyColor } from "@/lib/labels";
import { StatusBadge } from "@/components/ui";

type Row = {
  id: string; ref: string; code: string; t: string; f: string | null; s: string; sl: string;
  tp: string[]; ac: string; au: string[]; co: string[]; la: string | null;
};
type Index = { m: Row[]; l: Record<string, { n: string; p: string; s: string }> };

const PAGE = 50;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Explorer() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<Index | null>(null);
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(0);

  useEffect(() => {
    fetch("/data/index.json").then((r) => r.json()).then(setData);
  }, []);

  const f = {
    code: sp.get("code") ?? "",
    status: sp.get("status") ?? "",
    topic: sp.get("topic") ?? "",
    action: sp.get("action") ?? "",
    leg: sp.get("leg") ?? "",
    party: sp.get("party") ?? "",
    sort: sp.get("sort") ?? "recent",
  };
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    setPage(0);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };
  useEffect(() => {
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q) set("q", q);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const opts = useMemo(() => {
    if (!data) return null;
    const topics = new Set<string>(), actions = new Set<string>();
    for (const m of data.m) { m.tp.forEach((t) => topics.add(t)); actions.add(m.ac); }
    const legs = Object.entries(data.l).sort((a, b) => a[1].n.localeCompare(b[1].n));
    return { topics: [...topics].sort(), actions: [...actions].sort(), legs };
  }, [data]);

  const rows = useMemo(() => {
    if (!data) return [];
    const words = norm(sp.get("q") ?? "").split(/\s+/).filter(Boolean);
    let r = data.m.filter((m) => {
      if (f.code && m.code !== f.code) return false;
      if (f.status && m.s !== f.status) return false;
      if (f.topic && !m.tp.includes(f.topic)) return false;
      if (f.action && m.ac !== f.action) return false;
      if (f.leg && !m.au.includes(f.leg) && !m.co.includes(f.leg)) return false;
      if (f.party && ![...m.au].some((l) => data.l[l]?.p === f.party)) return false;
      if (words.length) {
        const hay = norm(`${m.ref} ${m.t} ${[...m.au, ...m.co].map((l) => data.l[l]?.n).join(" ")}`);
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const key = { recent: (m: Row) => m.la ?? "", filed: (m: Row) => m.f ?? "", number: (m: Row) => m.ref }[f.sort] ?? ((m: Row) => m.la ?? "");
    r = [...r].sort((a, b) => (key(b) > key(a) ? 1 : key(b) < key(a) ? -1 : 0));
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sp]);

  if (!data || !opts) return <p className="text-zinc-500">Cargando medidas…</p>;

  const sel = "rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm";
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.ceil(rows.length / PAGE);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por palabra, número (PC0133) o legislador…"
          className="min-w-72 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm"
        />
        <select className={sel} value={f.sort} onChange={(e) => set("sort", e.target.value === "recent" ? "" : e.target.value)}>
          <option value="recent">Actividad más reciente</option>
          <option value="filed">Radicación más reciente</option>
          <option value="number">Número</option>
        </select>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select className={sel} value={f.code} onChange={(e) => set("code", e.target.value)}>
          <option value="">Todo tipo de medida</option>
          {Object.entries(CODE_LABEL).map(([c, l]) => <option key={c} value={c}>{l}</option>)}
        </select>
        <select className={sel} value={f.status} onChange={(e) => set("status", e.target.value)}>
          <option value="">Cualquier estado</option>
          {Object.entries(STATUS).sort((a, b) => a[1].order - b[1].order).map(([s, v]) => <option key={s} value={s}>{v.label}</option>)}
        </select>
        <select className={sel} value={f.topic} onChange={(e) => set("topic", e.target.value)}>
          <option value="">Todos los temas</option>
          {opts.topics.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className={sel} value={f.action} onChange={(e) => set("action", e.target.value)}>
          <option value="">Toda acción</option>
          {opts.actions.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className={sel} value={f.party} onChange={(e) => set("party", e.target.value)}>
          <option value="">Autor de cualquier partido</option>
          {["PNP", "PPD", "PIP", "PD", "I"].map((p) => <option key={p} value={p}>{p === "I" ? "Independiente" : p}</option>)}
        </select>
        <select className={sel} value={f.leg} onChange={(e) => set("leg", e.target.value)}>
          <option value="">Cualquier legislador</option>
          {opts.legs.map(([lid, l]) => <option key={lid} value={lid}>{l.n} ({l.p})</option>)}
        </select>
        {[...sp.keys()].length > 0 && (
          <button className="text-sm text-zinc-500 underline" onClick={() => { setQ(""); router.replace(pathname); }}>
            Limpiar filtros
          </button>
        )}
      </div>

      <p className="mb-2 text-sm text-zinc-500">{num(rows.length)} medidas</p>
      <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
        {shown.map((m) => (
          <li key={m.id} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
              <a href={`/medidas/${m.id}`} className="font-mono font-semibold text-zinc-900 hover:underline">{m.ref}</a>
              <span>{CODE_LABEL[m.code]}</span>
              <StatusBadge status={m.s} label={m.sl} />
              <span>Radicada {fmtDate(m.f)}</span>
              {m.la && m.la !== m.f && <span>· Último trámite {fmtDate(m.la)}</span>}
            </div>
            <a href={`/medidas/${m.id}`} className="mt-1 line-clamp-2 block text-sm text-zinc-800 hover:text-zinc-950">{m.t}</a>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
              {m.au.map((l) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: partyColor(data.l[l]?.p) }} />
                  {data.l[l]?.n}
                </span>
              ))}
              {m.co.length > 0 && <span>+ {m.co.length} coautor{m.co.length > 1 ? "es" : ""}</span>}
              <span className="text-zinc-400">·</span>
              <span>{m.tp[0]}</span>
              <span className="text-zinc-400">·</span>
              <span>{m.ac}</span>
            </div>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded border px-3 py-1 disabled:opacity-40">Anterior</button>
          <span className="text-zinc-500">Página {page + 1} de {pages}</span>
          <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="rounded border px-3 py-1 disabled:opacity-40">Siguiente</button>
        </div>
      )}
    </div>
  );
}
