"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { fromARow, shardOf, signed, usd, usdShort, type Brief, type CRow } from "@/lib/contracts";
import { ContractItem } from "@/components/contract-list";

type Shard = { ents: string[]; cats: string[]; by: Record<string, { name: string; aka: string[]; c: CRow[] }> };
const slugE = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9&]+/g, " ").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export default function ContractorView() {
  const slug = useSearchParams().get("c") ?? "";
  const [data, setData] = useState<Shard | null>(null);
  const [err, setErr] = useState(false);
  const [sort, setSort] = useState<"grant" | "amt">("grant");
  useEffect(() => {
    if (!slug) return;
    fetch(`/contratos/c/${shardOf(slug)}.json`).then((r) => r.json()).then(setData).catch(() => setErr(true));
  }, [slug]);
  const p = data?.by[slug];
  const rows: Brief[] = useMemo(() => (p && data ? p.c.map((r) => ({
    id: r[0], num: r[1], ent: data.ents[r[2]], grant: r[3], from: r[4], to: r[5], amt: r[6], cat: data.cats[r[7]], svc: r[8],
    doc: r[9], amend: !!r[11], late: r[12], who: [], slugs: [], atyp: r[14] || undefined,
    fix: r[15] ? { registered: r[15], source: "Corregida al comparar con el documento del contrato (ver metodología)." } : undefined,
    adds: r[16] ?? 0, nam: r[17]?.length ?? 0, ams: (r[17] ?? []).map(fromARow),
  })) : []), [p, data]);
  if (!slug) return <p className="text-zinc-600">Busque un contratista en la página de <Link href="/contratos" className="underline">contratos</Link>.</p>;
  if (err || (data && !p)) return <p className="text-zinc-600">No encontramos ese contratista. <Link href="/contratos" className="underline">Volver a contratos</Link>.</p>;
  if (!p) return <p className="text-zinc-500">Cargando…</p>;

  const live = p.c.filter((r) => !r[10]);
  const total = live.reduce((s, r) => s + r[6], 0);
  const adds = live.reduce((s, r) => s + (r[16] ?? 0), 0);
  const byEnt = new Map<string, { n: number; amt: number }>();
  for (const r of live) {
    const e = data!.ents[r[2]];
    const x = byEnt.get(e) ?? { n: 0, amt: 0 };
    x.n += 1; x.amt += r[6];
    byEnt.set(e, x);
  }
  const ents = [...byEnt.entries()].sort((a, b) => b[1].amt - a[1].amt);
  const late = live.filter((r) => r[12] > 30).length;
  const shared = live.filter((r) => r[13] > 1).length;
  const sharedAmt = live.filter((r) => r[13] > 1).reduce((s, r) => s + r[6], 0);
  const sorted = [...rows].sort((a, b) => (sort === "amt" ? b.amt + (b.adds ?? 0) - a.amt - (a.adds ?? 0) : b.grant.localeCompare(a.grant)));
  const years = [...new Set(live.map((r) => r[3].slice(0, 4)))].sort();

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-zinc-500"><Link href="/contratos" className="hover:underline">Contratos</Link> / Contratista</div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{p.name}</h1>
        {p.aka.length > 0 && <p className="mt-1 text-sm text-zinc-500">También registrado como: {p.aka.join(" · ")}</p>}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Box label="Cuantía registrada" value={usd(total)} note={`${live.length} contratos${p.c.length > live.length ? ` · ${p.c.length - live.length} rescindidos aparte` : ""}${sharedAmt ? ` · ${usd(sharedAmt)} en contratos compartidos con otros contratistas` : ""}`} />
        <Box label="Entidades que lo contrataron" value={String(ents.length)} note={years.length ? `contratos de ${years.join(", ")}` : undefined} />
        <Box label="Firmados tarde" value={String(late)} note="más de 30 días después de comenzar" />
        <Box label="Con enmiendas" value={String(live.filter((r) => r[11]).length)} note={[adds ? `${signed(adds)} en enmiendas → ${usd(total + adds)} en total` : "", shared ? `${shared} contratos compartidos con otros contratistas` : ""].filter(Boolean).join(" · ") || undefined} />
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold">Por entidad</h2>
        <ul className="mt-3 space-y-1.5 text-sm">
          {ents.map(([e, x]) => (
            <li key={e} className="flex items-baseline justify-between gap-3">
              <Link href={`/contratos/agencia/${slugE(e)}`} className="min-w-0 truncate hover:underline">{e}</Link>
              <span className="shrink-0 tabular-nums text-zinc-600">{x.n} · <b className="text-zinc-900">{usdShort(x.amt)}</b></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Todos sus contratos ({p.c.length})</h2>
          <div className="flex gap-2 text-sm">
            {(["grant", "amt"] as const).map((k) => (
              <button key={k} onClick={() => setSort(k)} className={`rounded-full border px-3 py-0.5 ${sort === k ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300"}`}>
                {k === "grant" ? "Más recientes" : "Más grandes"}
              </button>
            ))}
          </div>
        </div>
        <ul className="divide-y divide-zinc-100">{sorted.map((c) => <ContractItem key={c.id} c={c} showWho={false} />)}</ul>
      </section>

      <p className="text-xs text-zinc-500">
        El Registro de Contratos no publica un identificador del contratista, así que se agrupan por nombre (sin distinguir
        mayúsculas, acentos ni puntuación). Dos personas o compañías con exactamente el mismo nombre aparecerían juntas.
        Verifique cada contrato en su registro oficial. <Link href="/metodologia#contratos" className="underline">Metodología</Link>.
      </p>
    </div>
  );
}

function Box({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="text-sm text-zinc-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {note && <div className="mt-1 text-xs text-zinc-500">{note}</div>}
    </div>
  );
}
