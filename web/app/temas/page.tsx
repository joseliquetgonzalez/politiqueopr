import Link from "next/link";
import { stats, measures } from "@/lib/data";
import { Card, PageHeader } from "@/components/ui";
import { BarList, Heatmap } from "@/components/charts";
import { num, pct } from "@/lib/labels";
import { BILLS, LAWMAKING } from "@/lib/analysis";

export const metadata = { title: "Temas y tendencias" };

export default function Page() {
  const st = stats();
  const ms = measures();
  const topics = Object.keys(st.topics).filter((t) => t !== "Otros");
  const months = Object.keys(st.topic_month).filter((m) => m >= "2025-01");

  // Recent focus: last 90 days of filings vs the whole term (substantive measures only)
  const lastDate = ms.reduce((d, m) => ((m.filed ?? "") > d ? m.filed! : d), "");
  const cutoff = new Date(new Date(lastDate).getTime() - 90 * 864e5).toISOString().slice(0, 10);
  const subst = ms.filter((m) => LAWMAKING.has(m.code));
  const recent = subst.filter((m) => (m.filed ?? "") >= cutoff);
  const share = (arr: typeof ms, t: string) => arr.filter((m) => m.topics[0] === t).length / (arr.length || 1);
  const shifts = topics
    .map((t) => ({ t, now: share(recent, t), all: share(subst, t), n: recent.filter((m) => m.topics[0] === t).length }))
    .sort((a, b) => b.now - b.all - (a.now - a.all));

  // Outcome by topic (bills only)
  const bills = ms.filter((m) => BILLS.has(m.code));
  const outcome = topics
    .map((t) => {
      const b = bills.filter((m) => m.topics[0] === t);
      return { t, n: b.length, law: b.filter((m) => m.status === "law").length, passedOne: b.filter((m) => ["law", "passed_one", "passed_both", "to_governor", "vetoed"].includes(m.status)).length };
    })
    .filter((x) => x.n >= 15)
    .sort((a, b) => b.law / b.n - a.law / a.n);

  return (
    <div className="space-y-6">
      <PageHeader title="Temas y tendencias">
        ¿En qué está trabajando la Legislatura y qué temas tienen más probabilidad de convertirse en ley? Cada medida se
        clasifica según palabras clave de su título oficial y la comisión a la que fue referida (
        <Link href="/metodologia#temas" className="underline">metodología</Link>).
      </PageHeader>

      <Card title="Temas por mes" sub="Medidas radicadas por tema principal (todas las medidas excepto nombramientos)">
        <Heatmap rows={topics} cols={months} get={st.topic_month} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Enfoque reciente" sub={`Proyectos y resoluciones conjuntas radicados en los últimos 90 días (${num(recent.length)}) comparado con todo el cuatrienio`}>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500"><tr><th className="pb-2">Tema</th><th className="pb-2 text-right">Últimos 90 días</th><th className="pb-2 text-right">Cuatrienio</th><th className="pb-2 text-right">Cambio</th></tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {shifts.map((s) => {
                const d = (s.now - s.all) * 100;
                return (
                  <tr key={s.t}>
                    <td className="py-1.5"><Link href={`/medidas?topic=${encodeURIComponent(s.t)}`} className="hover:underline">{s.t}</Link></td>
                    <td className="py-1.5 text-right tabular-nums">{(s.now * 100).toFixed(1)}% <span className="text-zinc-400">({s.n})</span></td>
                    <td className="py-1.5 text-right tabular-nums text-zinc-500">{(s.all * 100).toFixed(1)}%</td>
                    <td className={`py-1.5 text-right tabular-nums ${d > 1 ? "text-[#1757ac]" : d < -1 ? "text-[#a32021]" : "text-zinc-400"}`}>
                      {d > 0 ? "▲" : d < 0 ? "▼" : ""} {Math.abs(d).toFixed(1)} pts
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Card title="¿Qué temas se convierten en ley?" sub="Proyectos de ley por tema principal: % aprobados en al menos un cuerpo y % firmados como ley (mín. 15 proyectos)">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500"><tr><th className="pb-2">Tema</th><th className="pb-2 text-right">Proyectos</th><th className="pb-2 text-right">Aprobados ≥1 cuerpo</th><th className="pb-2 text-right">Ley</th></tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {outcome.map((o) => (
                <tr key={o.t}>
                  <td className="py-1.5">{o.t}</td>
                  <td className="py-1.5 text-right tabular-nums text-zinc-500">{num(o.n)}</td>
                  <td className="py-1.5 text-right tabular-nums">{pct(o.passedOne, o.n)}</td>
                  <td className="py-1.5 text-right font-medium tabular-nums">
                    <Link className="hover:underline" href={`/medidas?topic=${encodeURIComponent(o.t)}&status=law`}>{pct(o.law, o.n)}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Leyes vigentes que más se intentan enmendar" sub="Leyes citadas en el título de las medidas radicadas">
          <BarList rows={st.laws_referenced.slice(0, 15).map(([l, n]) => ({ label: `Ley ${l}`, value: n, href: `/medidas?q=${encodeURIComponent(l)}` }))} />
        </Card>
        <Card title="Carga de las comisiones" sub="Medidas referidas a cada comisión (Cámara y Senado)">
          <BarList rows={st.committees.slice(0, 15).map(([c, n]) => ({ label: c.replace(/^Comisión de /, ""), value: n }))} />
        </Card>
      </div>
    </div>
  );
}
