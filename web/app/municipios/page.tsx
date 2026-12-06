import Link from "next/link";
import { municipios, people, stats } from "@/lib/data";
import { Card, PageHeader, Stat } from "@/components/ui";
import { PRMap } from "@/components/prmap";
import { Scatter } from "@/components/scatter";
import { BarList } from "@/components/charts";
import { num, partyShort, NEUTRAL } from "@/lib/labels";
import MuniTable from "./table";

export const metadata = { title: "Municipios" };

export default function Page() {
  const st = stats();
  const g = st.geo;
  const ms = municipios();
  const byN = [...ms].sort((a, b) => b.n - a.n);
  const tip = Object.fromEntries(ms.map((m) => [m.slug, [
    `${num(m.n)} medidas · ${m.per10k.toFixed(1)} por 10 mil hab.`,
    `Población ${num(m.pop)} · pobreza ${(m.poverty * 100).toFixed(0)}%`,
  ]]));
  // Pearson correlation between poverty rate and mentions per 10k residents (stated, not interpreted)
  const corr = (() => {
    const xs = ms.map((m) => m.poverty), ys = ms.map((m) => m.per10k), n = ms.length;
    const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
  })();
  const strength = Math.abs(corr) < 0.1 ? "prácticamente nula" : Math.abs(corr) < 0.3 ? "débil" : Math.abs(corr) < 0.5 ? "moderada" : "fuerte";
  const legs = people().filter((l) => l.geo && l.district.kind !== "at_large" && l.geo.authored >= 10);
  const localShare = (l: (typeof legs)[number]) => l.geo!.local / l.geo!.authored;

  return (
    <div className="space-y-6">
      <PageHeader title="Municipios">
        ¿A qué lugares de Puerto Rico dirige su atención la Legislatura? Aquí se cuentan las medidas cuyo título oficial
        menciona un municipio por nombre: asignaciones de fondos, investigaciones, designaciones y proyectos locales.
        Las leyes de aplicación general, que afectan a toda la isla sin nombrar lugares, no aparecen en este conteo (
        <Link href="/metodologia#municipios" className="underline">metodología</Link>).
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat how="municipios" label="Medidas que nombran un municipio" value={num(g.with_mention)} note={`${((100 * g.bills_with_mention) / g.bills).toFixed(0)}% de los proyectos y resoluciones conjuntas`} />
        <Stat label="Más mencionado" value={byN[0].name} note={`${num(byN[0].n)} medidas`} />
        <Stat label="Menos mencionado" value={byN[byN.length - 1].name} note={`${num(byN[byN.length - 1].n)} medidas`} />
        <Stat how="municipios" label="Cuando un legislador de distrito nombra un lugar…" value={g.district_share_median != null ? `${(g.district_share_median * 100).toFixed(0)}%` : "—"} note="…es de su propio distrito (mediana)" />
      </div>

      <Card title="Mapa de atención legislativa" sub="Toque o pase el cursor sobre un municipio para ver el detalle; haga clic para abrir su página.">
        <PRMap viewBox={g.viewBox} shapes={g.shapes} tip={tip} metrics={[
          { key: "n", label: "Medidas que mencionan al municipio", values: Object.fromEntries(ms.map((m) => [m.slug, m.n])), fmt: "int", breaks: [10, 15, 20, 30, 45] },
          { key: "per10k", label: "Por cada 10,000 habitantes", values: Object.fromEntries(ms.map((m) => [m.slug, m.per10k])), fmt: "int", breaks: [3, 5, 8, 12, 20] },
        ]} />
        <p className="mt-3 text-xs text-zinc-500">
          El conteo total favorece a los municipios grandes; el conteo por habitante, a los pequeños. Vea ambos.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Atención legislativa y pobreza" sub="Cada punto es un municipio. Eje vertical: medidas que lo mencionan por cada 10,000 habitantes.">
          <Scatter
            points={ms.map((m) => ({ id: m.slug, label: m.name, x: m.poverty, y: m.per10k, href: `/municipios/${m.slug}`, lines: [`${num(m.n)} medidas · población ${num(m.pop)}`] }))}
            xLabel="Personas bajo el nivel de pobreza" yLabel="Medidas por 10 mil hab."
            xFmt="pct" yFmt="int" />
          <p className="mt-2 text-sm text-zinc-700">
            Relación entre pobreza y menciones por habitante: {strength} (correlación {corr.toFixed(2).replace(".", ",")}). Esto describe
            un patrón; no indica si la atención es adecuada ni por qué ocurre.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Pobreza: Censo de EE. UU., Encuesta sobre la Comunidad Estadounidense 2019–2023. Una medida puede mencionar varios municipios.
          </p>
        </Card>
        <Card title="Cuánto de lo que radica es local" sub="Legisladores de distrito: % de las medidas que radicó como autor que nombran un municipio o distrito específico">
          <p className="mb-3 text-xs text-zinc-600">
            Describe el enfoque, no la calidad ni la productividad: muchas leyes de aplicación general benefician a todos los distritos sin nombrarlos.
            Mínimo 10 medidas como autor.
          </p>
          <div className="max-h-[28rem] overflow-y-auto pr-1">
          <BarList unit="%" rows={[...legs].sort((a, b) => localShare(b) - localShare(a)).map((l) => ({
            label: `${l.name} (${partyShort(l.party)})`, value: Math.round(localShare(l) * 100), href: `/legisladores/${l.slug}`, color: NEUTRAL,
            note: `${l.geo!.local} de ${l.geo!.authored} medidas · ${l.district.label}`,
          }))} max={100} />
          </div>
        </Card>
      </div>

      <Card title="Los 78 municipios" sub="Toque un encabezado para ordenar">
        <MuniTable rows={ms.map((m) => ({
          slug: m.slug, name: m.name, pop: m.pop, poverty: m.poverty, income: m.income, n: m.n, per10k: m.per10k,
          ley: m.by.ley ?? 0, investigacion: m.by.investigacion ?? 0, reconocimiento: m.by.reconocimiento ?? 0, passed: m.passed,
        }))} />
        <p className="mt-3 text-xs text-zinc-500">Fuentes: {g.census_source}. Distritos: {g.district_source}.</p>
      </Card>
    </div>
  );
}
