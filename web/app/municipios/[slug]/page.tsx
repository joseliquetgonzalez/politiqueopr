export const dynamicParams = false;
import Link from "next/link";
import { notFound } from "next/navigation";
import { legislator, measure, municipio, municipios, stats } from "@/lib/data";
import { Card, MeasureList, PartyDot, Stat, FeedLink } from "@/components/ui";
import { PRMap } from "@/components/prmap";
import { BUCKET, num } from "@/lib/labels";

export function generateStaticParams() {
  return municipios().map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/municipios/[slug]">) {
  const m = municipio((await params).slug);
  return { title: m ? `${m.name} — medidas legislativas` : "Municipio", alternates: m && m.n ? { types: { "application/atom+xml": `/feeds/municipios/${m.slug}.xml` } } : undefined };
}

function Person({ lid, note }: { lid: string; note?: string }) {
  const L = legislator(lid);
  if (!L) return null;
  return (
    <li className="text-sm">
      <Link href={`/legisladores/${L.slug}`} className="font-medium hover:underline">{L.name}</Link>
      <div className="flex items-center gap-2 text-xs text-zinc-500"><PartyDot party={L.party} /> {note ?? L.position}</div>
    </li>
  );
}

export default async function Page({ params }: PageProps<"/municipios/[slug]">) {
  const m = municipio((await params).slug);
  if (!m) notFound();
  const g = stats().geo;
  const rank = [...municipios()].sort((a, b) => b.n - a.n).findIndex((x) => x.slug === m.slug) + 1;
  const items = m.measures.map((id) => measure(id)!).filter(Boolean);
  const nLaws = items.filter((x) => x.status === "law" || x.status === "joint_res_approved").length;
  const nRes = items.filter((x) => x.status === "approved").length;

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-zinc-500"><Link href="/municipios" className="hover:underline">Municipios</Link> /</div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{m.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Población {num(m.pop)} · {(m.poverty * 100).toFixed(0)}% bajo el nivel de pobreza · ingreso mediano del hogar ${num(m.income)}
          <span className="text-zinc-400"> (Censo, ACS 2019–2023)</span>
        </p>
        {m.n > 0 && <div className="mt-2"><FeedLink href={`/feeds/municipios/${m.slug}.xml`} label={`Seguir medidas sobre ${m.name}`} /></div>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Medidas que lo mencionan" value={num(m.n)} note={`#${rank} de 78 municipios`} />
        <Stat label="Por cada 10,000 habitantes" value={m.per10k.toFixed(1)} />
        <Stat label="Convertidas en ley" value={num(nLaws)} note="leyes y resoluciones conjuntas firmadas" />
        <Stat label="Resoluciones aprobadas" value={num(nRes)} note="de un solo cuerpo, como investigaciones o reconocimientos" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Ubicación">
            <PRMap viewBox={g.viewBox} shapes={g.shapes} highlight={[m.slug]} height={220} />
          </Card>
          <Card title={`Medidas que mencionan a ${m.name} (${num(m.n)})`} sub="Más recientes primero">
            {items.length ? (
              <MeasureList items={items.map((x) => ({ id: x.id, ref: x.ref, code: x.code, title: x.title, status: x.status, status_label: x.status_label, date: x.filed, dateLabel: "Radicada" }))} />
            ) : (
              <p className="text-sm text-zinc-500">Ninguna medida de este cuatrienio lo menciona por nombre en su título.</p>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Quién lo representa" sub="Según los distritos vigentes (redistribución de 2022)">
            <h3 className="mb-1 text-xs font-medium text-zinc-500">
              Cámara — {m.house.map((h) => `Distrito ${h.n}${h.part ? " (parte)" : ""}`).join(", ")}
            </h3>
            <ul className="mb-4 space-y-2">{m.reps.map((l) => <Person key={l} lid={l} />)}</ul>
            <h3 className="mb-1 text-xs font-medium text-zinc-500">Senado — {m.senate.length > 1 ? `Distritos ${m.senate.join(" y ")} (dividido entre ambos)` : `Distrito ${m.senate[0]}`}</h3>
            <ul className="mb-3 space-y-2">{m.senators.map((l) => <Person key={l} lid={l} />)}</ul>
            <p className="text-xs text-zinc-500">Además, los legisladores <Link href="/legisladores" className="underline">por acumulación</Link> representan a todo Puerto Rico.</p>
          </Card>
          <Card title="Quién radica medidas sobre este municipio" sub="Autores principales">
            {m.authors.length ? (
              <ul className="space-y-2">
                {m.authors.map((a) => {
                  const L = legislator(a.lid);
                  if (!L) return null;
                  return (
                    <li key={a.lid} className="flex items-start justify-between gap-2 text-sm">
                      <div>
                        <Link href={`/legisladores/${L.slug}`} className="font-medium hover:underline">{L.name}</Link>
                        <div className="flex items-center gap-2 text-xs text-zinc-500"><PartyDot party={L.party} />{a.local ? "Lo representa" : L.position}</div>
                      </div>
                      <span className="tabular-nums text-zinc-600">{a.n}</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-zinc-500">—</p>}
          </Card>
          <Card title="Qué tipo de medidas lo mencionan">
            <ul className="space-y-1 text-sm">
              {Object.entries(BUCKET).map(([k, label]) => (
                <li key={k} className="flex justify-between"><span className="text-zinc-600">{label}</span><span className="tabular-nums">{num(m.by[k as keyof typeof m.by] ?? 0)}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
