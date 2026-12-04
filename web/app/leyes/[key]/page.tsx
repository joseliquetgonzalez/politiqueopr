export const dynamicParams = false;
import Link from "next/link";
import { notFound } from "next/navigation";
import { law, lawPages, measure } from "@/lib/data";
import { Card, MeasureList, Stat } from "@/components/ui";
import { SegmentedBar } from "@/components/charts";
import { num, partyColor, PARTY_NAME, STATUS } from "@/lib/labels";

export function generateStaticParams() {
  return lawPages().map((l) => ({ key: l.key }));
}

export async function generateMetadata({ params }: PageProps<"/leyes/[key]">) {
  const l = law((await params).key);
  return { title: l ? `Ley ${l.key}${l.name ? ` — ${l.name}` : ""}` : "Ley" };
}

export default async function Page({ params }: PageProps<"/leyes/[key]">) {
  const l = law((await params).key);
  if (!l) notFound();
  const items = l.measures.map((id) => measure(id)!).filter(Boolean);
  const creator = l.created_by ? measure(l.created_by) : null;
  const byStatus = items.reduce<Record<string, number>>((a, m) => ((a[m.status] = (a[m.status] ?? 0) + 1), a), {});
  const partyTotal = Object.values(l.parties).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-zinc-500"><Link href="/leyes" className="hover:underline">Leyes</Link> /</div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{l.name ?? `Ley ${l.key}`}</h1>
        <p className="mt-1 font-mono text-sm text-zinc-500">Ley {l.key}</p>
        {creator && (
          <p className="mt-2 text-sm text-zinc-700">
            Creada en este cuatrienio por <a href={`/medidas/${creator.id}`} className="font-mono font-semibold underline">{creator.ref}</a>.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Medidas que la citan" value={num(l.n)} note={`#${l.rank} entre las leyes más citadas`} />
        <Stat label="Ya aprobadas" value={num(l.passed)} note={`${num(l.became_law)} convertidas en ley · ${num(l.passed - l.became_law)} otras aprobadas`} />
        <Stat label="Aún en trámite o no aprobadas" value={num(l.n - l.passed)} />
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="text-sm text-zinc-500">Temas más comunes</div>
          <ul className="mt-1 space-y-0.5 text-sm font-medium">{l.topics.map((t) => <li key={t}>{t}</li>)}</ul>
          <div className="mt-1 text-xs text-zinc-500">de las medidas que la citan</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title={`Medidas que la citan (${num(l.n)})`} right={<a href={`/medidas?law=${l.key}`} className="whitespace-nowrap text-sm text-zinc-500 underline">Filtrar en el buscador</a>} sub="Más recientes primero. Citar una ley suele significar enmendarla, aunque algunas solo la mencionan.">
          <MeasureList items={items.map((m) => ({ id: m.id, ref: m.ref, code: m.code, title: m.title, status: m.status, status_label: m.status_label, date: m.filed, dateLabel: "Radicada" }))} />
        </Card>
        <div className="space-y-6">
          <Card title="¿En qué etapa están?">
            <ul className="space-y-1 text-sm">
              {Object.entries(byStatus).sort((a, b) => (STATUS[a[0]]?.order ?? 99) - (STATUS[b[0]]?.order ?? 99)).map(([s, n]) => (
                <li key={s} className="flex justify-between"><span className="text-zinc-600">{STATUS[s]?.label ?? s}</span><span className="tabular-nums">{n}</span></li>
              ))}
            </ul>
          </Card>
          {partyTotal > 0 && (
            <Card title="Partido de los autores" sub="Autores principales de las medidas que la citan">
              <SegmentedBar parts={Object.entries(l.parties).map(([p, n]) => ({ label: PARTY_NAME[p] ?? p, value: n, color: partyColor(p) }))} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
