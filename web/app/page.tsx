import Link from "next/link";
import { measures, stats, people, measure, municipios } from "@/lib/data";
import { PRMap } from "@/components/prmap";
import { funnel, BILLS } from "@/lib/analysis";
import { Card, Stat, PageHeader, MeasureList } from "@/components/ui";
import { BarList, MonthColumns, SegmentedBar } from "@/components/charts";
import { num, pct, fmtDate, STATUS, SERIES, partyColor, PARTY_NAME, CODE_GROUP, HIGHLIGHT } from "@/lib/labels";

export default function Home() {
  const ms = measures();
  const st = stats();
  const legs = people();
  const bills = ms.filter((m) => BILLS.has(m.code));
  const f = funnel(bills);
  const months = Object.entries(st.by_month).filter(([k]) => k >= "2025-01");

  const groups: Record<string, number> = {};
  for (const [c, n] of Object.entries(st.codes)) groups[CODE_GROUP[c]] = (groups[CODE_GROUP[c]] ?? 0) + n;

  const billStatus: Record<string, number> = {};
  for (const m of bills) billStatus[m.status] = (billStatus[m.status] ?? 0) + 1;
  const statusParts = Object.entries(billStatus)
    .sort((a, b) => STATUS[a[0]].order - STATUS[b[0]].order)
    .map(([s, n]) => ({
      label: STATUS[s].label,
      value: n,
      color: { good: "#0aac23", bad: "#dc3c3d", warn: "#fbb315", progress: "#84b9f3", neutral: "#d4d4d8" }[STATUS[s].tone],
    }));

  const top = [...legs].sort((a, b) => b.authored - a.authored).slice(0, 10);
  const topLaws = [...legs].sort((a, b) => b.laws - a.laws).slice(0, 10);

  const actionRows = Object.entries(st.actions)
    .filter(([a]) => a !== "Nombramiento")
    .map(([label, value]) => ({ label, value, color: SERIES[0] }));

  const recentLaws = st.recent_laws.map((id) => measure(id)!).map((m) => ({
    id: m.id, ref: m.ref, code: m.code, title: m.purpose ? `${m.purpose}.` : m.title, status: m.status, status_label: m.status_label,
    date: m.last_action?.date, dateLabel: "firmada", event: m.topics[0],
  }));
  const recent = st.recent_activity.slice(0, 10).map((id) => measure(id)!).map((m) => ({
    id: m.id, ref: m.ref, code: m.code, title: m.title, status: m.status, status_label: m.status_label,
    event: m.last_action?.name, date: m.last_action?.date,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={`Asamblea Legislativa ${st.cuatrienio}`}>
        Todas las medidas radicadas en la Cámara y el Senado de Puerto Rico durante el cuatrienio, con su trámite oficial.
        Datos actualizados al {fmtDate(st.updated)}.
      </PageHeader>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold tracking-tight">Así se hace una ley</h2>
          <Link href="/como-funciona" className="text-sm text-zinc-600 underline">Cómo funciona la Legislatura →</Link>
        </div>
        <p className="mt-1 text-sm text-zinc-500">
          51 representantes y 27 senadores. Cada proyecto debe pasar por ambos cuerpos y la firma del Ejecutivo. Cifras de este cuatrienio.
        </p>
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Se radica", f.filed, "proyectos"],
            ["Comisión lo estudia", f.reported, "con informe"],
            ["Un cuerpo lo aprueba", f.passedOne, "aprobados"],
            ["El otro cuerpo también", f.passedBoth, "en ambos"],
            ["Ejecutivo firma o veta", f.vetoed, "vetados"],
            ["Es ley", f.law, "leyes"],
          ].map(([label, n, unit], i) => (
            <li key={label as string} className={`rounded-lg p-3 ${i === 5 ? "bg-green-50" : "bg-zinc-50"}`}>
              <div className="text-xs text-zinc-500">{i + 1}. {label}</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{num(n as number)}</div>
              <div className="text-xs text-zinc-500">{unit}</div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat how="tipos" label="Medidas radicadas" value={num(st.total)} note={Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${num(n)} ${g.toLowerCase()}`).slice(0, 3).join(" · ")} />
        <Stat label="Proyectos de ley" value={num(bills.length)} note={`${num(st.codes.PC ?? 0)} Cámara · ${num(st.codes.PS ?? 0)} Senado`} />
        <Stat how="estados" label="Leyes aprobadas" value={num(st.n_laws)} note={`${pct(f.law, f.filed)} de los proyectos radicados`} />
        <Stat how="estados" label="Tiempo mediano a ley" value={st.median_days_to_law != null ? `${st.median_days_to_law} días` : "—"} note="desde la radicación hasta la firma" />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="¿Qué pasa con un proyecto de ley?" sub="Proyectos de la Cámara y del Senado según la etapa más avanzada que alcanzaron">
          <BarList
            max={f.filed}
            rows={[
              { label: "Radicados", value: f.filed, color: "#cce3fd" },
              { label: "Con informe de comisión", value: f.reported, color: "#84b9f3" },
              { label: "Aprobados en un cuerpo", value: f.passedOne, color: "#338ced" },
              { label: "Aprobados en ambos cuerpos", value: f.passedBoth, color: "#2370cd" },
              { label: "Firmados como ley", value: f.law, color: "#0e3d7e" },
            ]}
          />
          <p className="mt-4 text-sm text-zinc-500">
            De cada 100 proyectos radicados, {Math.round((100 * f.passedOne) / f.filed)} se aprueban en al menos un cuerpo y{" "}
            {Math.round((100 * f.law) / f.filed)} se convierten en ley. {num(f.vetoed)} fueron vetados por el Ejecutivo.
          </p>
          <div className="mt-5">
            <div className="mb-2 text-sm font-medium text-zinc-700">Estado actual de los proyectos de ley</div>
            <SegmentedBar parts={statusParts} />
          </div>
        </Card>

        <Card className="lg:col-span-2" title="¿Qué tipo de medidas se radican?" sub="Según la acción que propone el título oficial (excluye nombramientos)">
          <BarList rows={actionRows} />
          <p className="mt-3 text-xs text-zinc-500">
            <Link href="/metodologia#accion" className="underline">Cómo se clasifica</Link>
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Las leyes que más se están cambiando" sub="Medidas de este cuatrienio que citan cada ley" right={<Link href="/leyes" className="text-sm text-zinc-500 underline">Ver todas</Link>}>
          <BarList rows={st.laws_top.slice(0, 8).map((l) => ({ label: l.name ?? `Ley ${l.key}`, value: l.n, href: `/leyes/${l.key}`, note: `Ley ${l.key}` }))} />
        </Card>
        <Card title="Dónde pone su atención" sub="Medidas que nombran cada municipio en su título" right={<Link href="/municipios" className="text-sm text-zinc-500 underline">Ver mapa</Link>}>
          <PRMap viewBox={st.geo.viewBox} shapes={st.geo.shapes} metrics={[{ key: "n", label: "Medidas", values: Object.fromEntries(municipios().map((m) => [m.slug, m.n])), fmt: "int", breaks: [10, 15, 20, 30, 45] }]} />
        </Card>
        <Card title="Fuera de lo común" sub="Medidas que se apartan de lo típico, por un dato verificable">
          <ul className="space-y-2.5 text-sm">
            {Object.entries(HIGHLIGHT).filter(([k]) => st.highlights.counts[k as keyof typeof st.highlights.counts]).map(([k, v]) => (
              <li key={k}>
                <a href={`/medidas?hl=${k}`} className="flex items-baseline justify-between gap-3 hover:underline">
                  <span className="font-medium">{v.label}</span>
                  <span className="tabular-nums text-zinc-600">{num(st.highlights.counts[k as keyof typeof st.highlights.counts] ?? 0)}</span>
                </a>
                <p className="text-xs text-zinc-500">{v.explain}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Medidas radicadas por mes" sub="Todas las medidas, ambos cuerpos">
          <MonthColumns label="Medidas radicadas" data={months.map(([month, v]) => ({ month, value: v.filed ?? 0 }))} />
        </Card>
        <Card title="Leyes firmadas por mes" sub="Fecha en que la medida se convirtió en ley">
          <MonthColumns label="Leyes" color="#0aac23" data={months.map(([month, v]) => ({ month, value: v.laws ?? 0 }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Quién radica más" sub="Medidas radicadas como autor principal (no incluye coautorías)" right={<Link href="/legisladores" className="text-sm text-zinc-500 underline">Ver todos</Link>}>
          <BarList subLabel="aprobadas" rows={top.map((l) => ({ label: `${l.name} (${l.party})`, value: l.authored, href: `/legisladores/${l.slug}`, color: "#84b9f3" }))} />
        </Card>
        <Card title="Quién logra más leyes" sub="Leyes en las que participó como autor o coautor" right={<Link href="/legisladores?sort=laws" className="text-sm text-zinc-500 underline">Ver todos</Link>}>
          <BarList rows={topLaws.map((l) => ({ label: `${l.name} (${l.party})`, value: l.laws, href: `/legisladores/${l.slug}`, color: "#0aac23" }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Leyes más recientes" sub="Su propósito declarado, según el título oficial" right={<Link href="/medidas?status=law" className="text-sm text-zinc-500 underline">Todas las leyes</Link>}>
          <MeasureList items={recentLaws.slice(0, 8)} />
        </Card>
        <Card title="Composición" sub="Legisladores con medidas radicadas, por partido según SUTRA">
          <ul className="space-y-2 text-sm">
            {Object.entries(st.parties).sort((a, b) => b[1] - a[1]).map(([p, n]) => (
              <li key={p} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: partyColor(p) }} />
                  {PARTY_NAME[p] ?? p}
                </span>
                <span className="tabular-nums text-zinc-500">{n}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-zinc-500">Suma más de 78 porque incluye a quienes sustituyeron a otro legislador durante el cuatrienio.</p>
          <h3 className="mb-2 mt-6 text-sm font-medium">Actividad más reciente</h3>
          <MeasureList items={recent.slice(0, 5)} />
        </Card>
      </div>
    </div>
  );
}
