import Link from "next/link";
import { lawPages, stats } from "@/lib/data";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarList } from "@/components/charts";
import { num } from "@/lib/labels";
import LawList from "./list";

export const metadata = { title: "Leyes en revisión" };

export default function Page() {
  const st = stats();
  const s = st.laws_summary;
  const top = st.laws_top;
  return (
    <div className="space-y-6">
      <PageHeader title="Leyes en revisión: qué leyes existentes se quieren cambiar">
        La mayoría de las medidas no crean leyes nuevas: enmiendan leyes existentes. Agrupar las medidas según la ley que
        citan muestra dónde se concentra el esfuerzo legislativo, más allá de cada cambio técnico (
        <Link href="/metodologia#leyes" className="underline">metodología</Link>). Para ver las leyes nuevas aprobadas este
        cuatrienio, vaya a <Link href="/medidas?status=law" className="underline">Medidas → Convertidas en ley</Link>.
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat how="leyes" label="Leyes distintas citadas" value={num(s.distinct)} note="en los títulos de las medidas del cuatrienio" />
        <Stat label="Medidas que citan una ley" value={num(s.measures_citing)} note={`de ${num(st.total)} medidas`} />
        <Stat label="Concentradas en 10 leyes" value={`${(s.top10_share * 100).toFixed(0)}%`} note="de esas medidas citan alguna de las 10 leyes más citadas" />
        <Stat label="La más citada" value={`Ley ${top[0].key}`} note={`${top[0].name ?? ""} · ${num(top[0].n)} medidas`} />
      </div>

      <Card title="Las 20 leyes con más propuestas de cambio" sub="Barra clara: medidas que la citan · barra oscura: de esas, las que ya se convirtieron en ley. Cifra: medidas · ya son ley">
        <BarList subLabel="Ya son ley" rows={top.slice(0, 20).map((l) => ({
          label: `${l.name ?? `Ley ${l.key}`}`, value: l.n, sub: l.became_law, href: `/leyes/${l.key}`,
          note: `Ley ${l.key} · ${l.n} medidas · ${l.became_law} ya son ley · ${l.topics.join(", ")}`,
        }))} />
      </Card>

      <Card title="Todas las leyes citadas por dos o más medidas" sub={`${num(lawPages().length)} leyes`}>
        <LawList rows={lawPages().map((l) => ({ key: l.key, name: l.name, n: l.n, passed: l.passed, became_law: l.became_law, topic: l.topics[0] ?? "" }))} />
      </Card>
    </div>
  );
}
