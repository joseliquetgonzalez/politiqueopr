import { people, stats, measures } from "@/lib/data";
import { Card, PageHeader } from "@/components/ui";
import { BarList } from "@/components/charts";
import Network from "@/components/network";
import { partyColor, partyShort, num, pct } from "@/lib/labels";

export const metadata = { title: "Colaboración" };

const PARTIES = ["PNP", "PPD", "PIP", "PD", "I"];

export default function Page() {
  const legs = people();
  const st = stats();
  const ms = measures()
    .map((m) => ({ ...m, authors: m.authors.filter((a) => !a.group) }))
    .filter((m) => m.authors.length > 0);
  const multi = ms.filter((m) => m.authors.length > 1);
  const crossM = multi.filter((m) => new Set(m.authors.map((a) => a.party)).size > 1);
  const crossLaw = crossM.filter((m) => m.status === "law").length;
  const soloLaw = ms.filter((m) => m.authors.length === 1 && m.status === "law").length;
  const soloBills = ms.filter((m) => m.authors.length === 1 && ["PC", "PS"].includes(m.code)).length;
  const crossBills = crossM.filter((m) => ["PC", "PS"].includes(m.code)).length;

  // party × party: number of measures co-signed by at least one member of each party
  const matrix: Record<string, Record<string, number>> = {};
  for (const m of multi) {
    const ps = [...new Set(m.authors.map((a) => a.party))];
    for (const a of ps) for (const b of ps) {
      matrix[a] ??= {};
      matrix[a][b] = (matrix[a][b] ?? 0) + (a === b && m.authors.filter((x) => x.party === a).length < 2 ? 0 : 1);
    }
  }
  const maxCell = Math.max(...PARTIES.flatMap((a) => PARTIES.filter((b) => a !== b).map((b) => matrix[a]?.[b] ?? 0)), 1);

  const topCross = [...legs].filter((l) => l.collab_total > 20).sort((a, b) => b.cross_party / b.collab_total - a.cross_party / a.collab_total).slice(0, 12);
  const topCollab = [...legs].sort((a, b) => b.n_collaborators - a.n_collaborators).slice(0, 12);
  const byName = Object.fromEntries(legs.map((l) => [l.lid, l]));
  const pairs = st.edges.slice(0, 15);

  return (
    <div className="space-y-6">
      <PageHeader title="Colaboración">
        ¿Quién trabaja con quién? Se considera colaboración cuando dos legisladores firman la misma medida, como autores o
        coautores. Esto incluye medidas de bloque partidista y de felicitación, por lo que alta colaboración no implica
        necesariamente acuerdos de fondo.
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4"><div className="text-sm text-zinc-500">Medidas con más de un firmante</div><div className="mt-1 text-3xl font-semibold">{pct(multi.length, ms.length)}</div><div className="text-xs text-zinc-500">{num(multi.length)} de {num(ms.length)}</div></div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4"><div className="text-sm text-zinc-500">Medidas multipartidistas</div><div className="mt-1 text-3xl font-semibold">{num(crossM.length)}</div><div className="text-xs text-zinc-500">{pct(crossM.length, ms.length)} del total</div></div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4"><div className="text-sm text-zinc-500">Proyectos multipartidistas que son ley</div><div className="mt-1 text-3xl font-semibold">{pct(crossLaw, crossBills)}</div><div className="text-xs text-zinc-500">{num(crossLaw)} de {num(crossBills)} proyectos</div></div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4"><div className="text-sm text-zinc-500">Proyectos de un solo autor que son ley</div><div className="mt-1 text-3xl font-semibold">{pct(soloLaw, soloBills)}</div><div className="text-xs text-zinc-500">{num(soloLaw)} de {num(soloBills)} proyectos</div></div>
      </div>

      <Card title="Red de coautoría" sub="Legisladores agrupados por partido; tamaño según el número de medidas">
        <Network
          nodes={legs.map((l) => ({ lid: l.lid, name: l.name, party: l.party, slug: l.slug, chamber: l.chamber, total: l.total }))}
          edges={st.edges}
        />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Entre partidos" sub="Medidas firmadas en conjunto por miembros de ambos partidos (diagonal: por 2+ miembros del mismo partido)">
          <table className="text-sm">
            <thead>
              <tr><th />{PARTIES.map((p) => <th key={p} className="px-2 pb-2 text-xs font-medium">{partyShort(p)}</th>)}</tr>
            </thead>
            <tbody>
              {PARTIES.map((a) => (
                <tr key={a}>
                  <th className="pr-3 text-left text-xs font-medium"><span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: partyColor(a) }} />{partyShort(a)}</th>
                  {PARTIES.map((b) => {
                    const v = matrix[a]?.[b] ?? 0;
                    const diag = a === b;
                    const t = diag ? 0 : v / maxCell;
                    return (
                      <td key={b} className="p-[1px]">
                        <div title={`${partyShort(a)} + ${partyShort(b)}: ${v} medidas`} className="flex h-11 w-14 items-center justify-center rounded text-xs tabular-nums"
                          style={{ background: diag ? "#f4f4f5" : `rgba(106,76,226,${0.08 + 0.75 * t})`, color: t > 0.5 ? "#fff" : "#3f3f46" }}>
                          {num(v)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Duplas más frecuentes" sub="Pares de legisladores con más medidas firmadas juntos">
          <BarList rows={pairs.map((e) => ({
            label: `${byName[e.a]?.name.split(" ").slice(0, 2).join(" ")} + ${byName[e.b]?.name.split(" ").slice(0, 2).join(" ")}`,
            value: e.w, color: e.cross ? "#6a4ce2" : partyColor(byName[e.a]?.party),
          }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Más colaboración con otros partidos" sub="% de sus co-firmas que son con legisladores de otro partido (mín. 20 co-firmas)">
          <BarList unit="%" max={100} rows={topCross.map((l) => ({ label: `${l.name} (${partyShort(l.party)})`, value: Math.round((100 * l.cross_party) / l.collab_total), href: `/legisladores/${l.slug}`, color: partyColor(l.party) }))} />
        </Card>
        <Card title="Red más amplia" sub="Número de legisladores distintos con quienes ha firmado">
          <BarList rows={topCollab.map((l) => ({ label: `${l.name} (${partyShort(l.party)})`, value: l.n_collaborators, href: `/legisladores/${l.slug}`, color: partyColor(l.party) }))} />
        </Card>
      </div>
    </div>
  );
}
