export const dynamicParams = false;
import Link from "next/link";
import { notFound } from "next/navigation";
import { legislators, people, legislatorBySlug, legislator, measure } from "@/lib/data";
import { Card, Stat, MeasureList, PartyDot, FeedLink } from "@/components/ui";
import { VotingSection } from "@/components/voting";
import { DistrictSection } from "@/components/district";
import { BarList, MonthColumns, SegmentedBar } from "@/components/charts";
import { PARTY_NAME, STATUS, num, pct, NEUTRAL } from "@/lib/labels";

export function generateStaticParams() {
  return legislators().map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/legisladores/[slug]">) {
  const l = legislatorBySlug((await params).slug);
  return { title: l?.name ?? "Legislador", alternates: l && !l.group ? { types: { "application/atom+xml": `/feeds/legisladores/${l.slug}.xml` } } : undefined };
}

export default async function Page({ params }: PageProps<"/legisladores/[slug]">) {
  const l = legislatorBySlug((await params).slug);
  if (!l) notFound();
  const peers = people().filter((x) => x.chamber === l.chamber);
  const rank = [...peers].sort((a, b) => b.authored - a.authored).findIndex((x) => x.lid === l.lid) + 1;
  const ms = l.measures.map((id) => measure(id)!).sort((a, b) => ((b.last_action?.date ?? "") > (a.last_action?.date ?? "") ? 1 : -1));
  const laws = ms.filter((m) => m.status === "law");
  const months = Object.entries(l.by_month).filter(([k]) => k >= "2025-01");

  const statusParts = Object.entries(l.by_status)
    .sort((a, b) => STATUS[a[0]].order - STATUS[b[0]].order)
    .map(([s, n]) => ({
      label: STATUS[s].label, value: n,
      color: { good: "#0aac23", bad: "#dc3c3d", warn: "#fbb315", progress: "#84b9f3", neutral: "#d4d4d8" }[STATUS[s].tone],
    }));
  const row = (m: (typeof ms)[0]) => ({ id: m.id, ref: m.ref, code: m.code, title: m.title, status: m.status, status_label: m.status_label, date: m.last_action?.date });
  const collabs = l.collaborators.map((c) => ({ c, L: legislator(c.lid)! }));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/legisladores" className="text-sm text-zinc-500 hover:underline">Legisladores</Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{l.name}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-zinc-600">
          <PartyDot party={l.party} /> <span>{PARTY_NAME[l.party] ?? l.party}</span> · <span>{l.position || l.chamber}</span>{/Acumulaci/.test(l.position) && <span className="text-sm text-zinc-500">(electo por toda la isla)</span>}
          {!l.group && <FeedLink href={`/feeds/legisladores/${l.slug}.xml`} />}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Como autor" value={num(l.authored)} note={l.group ? "delegación de partido" : `#${rank} de ${peers.length} en ${l.chamber === "Senado" ? "el Senado" : "la Cámara"}`} />
        <Stat label="Como coautor" value={num(l.coauthored)} />
        <Stat label="Leyes" value={num(l.laws)} note="como autor o coautor" />
        <Stat how="estados" label="Medidas aprobadas" value={pct(l.passed, l.total)} note={`${num(l.passed)} de ${num(l.total)} · incluye resoluciones de un cuerpo`} />
        <Stat how="colaboracion" label="Colaboradores" value={num(l.n_collaborators)} note={`${pct(l.cross_party, l.collab_total)} de co-firmas con otros partidos`} />
      </div>

      <VotingSection l={l} peers={peers} />

      <DistrictSection l={l} />

      <h2 className="pt-2 text-xl font-semibold tracking-tight">Sus medidas</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Estado de sus medidas">
          <SegmentedBar parts={statusParts} />
        </Card>
        <Card title="Medidas por mes" sub="Autor o coautor, por fecha de radicación">
          <MonthColumns label="Medidas" height={130} data={months.map(([month, value]) => ({ month, value }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Temas principales" sub="Tema principal de cada medida">
          <BarList rows={Object.entries(l.topics).slice(0, 8).map(([label, value]) => ({ label, value, href: `/medidas?leg=${l.lid}&topic=${encodeURIComponent(label)}` }))} />
        </Card>
        <Card title="Tipo de medidas">
          <BarList rows={Object.entries(l.actions).slice(0, 8).map(([label, value]) => ({ label, value, href: `/medidas?leg=${l.lid}&action=${encodeURIComponent(label)}` }))} />
        </Card>
        <Card title="Con quién colabora más" sub="Medidas firmadas en conjunto">
          <BarList rows={collabs.slice(0, 10).map(({ c, L }) => ({ label: `${L.name} (${L.party})`, value: c.count, href: `/legisladores/${L.slug}`, color: NEUTRAL }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`Leyes (${laws.length})`}>
          {laws.length ? <MeasureList items={laws.slice(0, 15).map(row)} /> : <p className="text-sm text-zinc-500">Ninguna aún este cuatrienio.</p>}
          {laws.length > 15 && <Link className="text-sm underline" href={`/medidas?leg=${l.lid}&status=law`}>Ver las {laws.length}</Link>}
        </Card>
        <Card title="Actividad reciente" right={<Link className="text-sm text-zinc-500 underline" href={`/medidas?leg=${l.lid}`}>Todas sus medidas ({ms.length})</Link>}>
          <MeasureList items={ms.slice(0, 15).map(row)} />
        </Card>
      </div>
    </div>
  );
}
