import Link from "next/link";
import { notFound } from "next/navigation";
import { committee, committees, measure } from "@/lib/data";
import { Card, MeasureList, PageHeader, Stat, type MeasureRow } from "@/components/ui";
import { SegmentedBar } from "@/components/charts";
import { num } from "@/lib/labels";

export const dynamicParams = false;
export function generateStaticParams() {
  return committees().map((c) => ({ slug: c.slug }));
}
export async function generateMetadata({ params }: PageProps<"/comisiones/[slug]">) {
  const c = committee((await params).slug);
  return { title: c ? `${c.name} (${c.chamber})` : "Comisión" };
}

const OUT = { reported: "Informe a favor", unfavorable: "No recomendada", relieved: "Relevada de la comisión" } as const;

export default async function Page({ params }: PageProps<"/comisiones/[slug]">) {
  const c = committee((await params).slug);
  if (!c) notFound();
  const row = (id: string, extra: Partial<MeasureRow>): MeasureRow | null => {
    const m = measure(id);
    return m ? { id: m.id, ref: m.ref, code: m.code, title: m.title, status: m.status, status_label: m.status_label, ...extra } : null;
  };
  const waiting = c.waiting.slice(0, 40).map((w) => row(w.id, { event: `Esperando ${num(w.days)} días`, date: w.since, dateLabel: "desde" })).filter(Boolean) as MeasureRow[];
  const recent = c.recent.slice(0, 20).map((r) => row(r.id, { event: `${OUT[r.outcome]} tras ${num(r.days)} días`, date: r.date })).filter(Boolean) as MeasureRow[];
  return (
    <div className="space-y-6">
      <PageHeader title={c.name}>
        {c.chamber === "Senado" ? "Senado de Puerto Rico" : "Cámara de Representantes"} ·{" "}
        <Link href="/comisiones" className="underline">todas las comisiones</Link>
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Medidas recibidas" value={num(c.referred)} note={Object.entries(c.codes).slice(0, 4).map(([k, n]) => `${k} ${n}`).join(" · ")} />
        <Stat label="Tiempo típico hasta el informe" value={c.median_days != null ? `${c.median_days} días` : "—"} note="mediana, desde el referido" />
        <Stat label="Esperando informe" value={num(c.open)} note={`${num(c.open_over_180)} por más de 6 meses`} />
        <Stat label="Con informe" value={num(c.reported + c.unfavorable)} note={`${num(c.reported)} a favor · ${num(c.unfavorable)} en contra`} />
      </div>
      <Card title="Qué pasó con lo que recibió" sub="“Sin informe propio”: la medida siguió su curso o terminó sin que esta comisión informara (común cuando es la segunda comisión).">
        <SegmentedBar parts={[
          { label: "Informe a favor", value: c.reported, color: "#4a6fa5" },
          { label: "No recomendada", value: c.unfavorable, color: "#b8574d" },
          { label: "Relevada", value: c.relieved, color: "#8e8e99" },
          { label: "Sin informe propio", value: c.no_report, color: "#c9c9cf" },
          { label: "Esperando", value: c.open, color: "#e3c27a" },
        ]} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Esperando informe (${num(c.open)})`} sub="Las que llevan más tiempo primero">
          {waiting.length ? <MeasureList items={waiting} /> : <p className="text-sm text-zinc-500">Ninguna.</p>}
          {c.open > 40 && <p className="mt-2 text-xs text-zinc-500">Mostrando las 40 más antiguas.</p>}
        </Card>
        <Card title="Informes más recientes">
          {recent.length ? <MeasureList items={recent} /> : <p className="text-sm text-zinc-500">Ninguno.</p>}
        </Card>
      </div>
    </div>
  );
}
