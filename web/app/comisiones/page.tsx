import Link from "next/link";
import { committees, stats } from "@/lib/data";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarList } from "@/components/charts";
import { fmtDate, num, NEUTRAL } from "@/lib/labels";
import ComTable from "./table";

export const metadata = { title: "Comisiones" };

export default function Page() {
  const cs = committees();
  const s = stats().committees_summary;
  const stuck = [...cs].sort((a, b) => b.open_over_180 - a.open_over_180).slice(0, 12);
  return (
    <div className="space-y-6">
      <PageHeader title="Comisiones: dónde se detienen las medidas">
        Casi toda medida pasa primero por una o más comisiones. La comisión estudia la medida y rinde un <b>informe</b> que
        recomienda aprobarla (con o sin cambios) o no aprobarla. Si nunca rinde informe, la medida no llega a votarse, salvo
        que el cuerpo la releve. Aquí se cuenta qué recibe cada comisión, qué informa y qué sigue esperando
        (<Link href="/metodologia#comisiones" className="underline">metodología</Link>).
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Referidos a comisión" value={num(s.referrals)} note={`a ${s.n} comisiones de ambas cámaras`} />
        <Stat how="comisiones" label="Tiempo típico hasta el informe" value={`${s.median_days} días`} note="mediana, desde el referido" />
        <Stat how="comisiones" label="Medidas esperando informe" value={num(s.open)} note="referidos abiertos hoy" />
        <Stat label="Esperando más de 6 meses" value={num(s.open_over_180)} note={`al ${fmtDate(s.as_of)}`} />
      </div>

      <Card title="Comisiones con más medidas esperando más de 6 meses" sub="Referidos sin informe por más de 180 días">
        <BarList rows={stuck.map((c) => ({ label: `${c.name.replace(/^Comisión (de |del |para )?/, "")} (${c.chamber})`, value: c.open_over_180, href: `/comisiones/${c.slug}`, color: NEUTRAL }))} />
      </Card>

      <Card title="Todas las comisiones" sub="Haga clic en una columna para ordenar. Una medida puede ir a varias comisiones; cada referido se cuenta por separado.">
        <ComTable rows={cs.map(({ slug, name, chamber, referred, reported, unfavorable, relieved, open, median_days, open_over_180 }) =>
          ({ slug, name, chamber, referred, reported, unfavorable, relieved, open, median_days, open_over_180 }))} />
      </Card>
    </div>
  );
}
