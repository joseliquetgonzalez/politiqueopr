import Link from "next/link";
import { budget, type BudgetYear } from "@/lib/data";
import { Card, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { BarList } from "@/components/charts";
import { fmtDate, NEUTRAL } from "@/lib/labels";
import AgencyTable from "./table";

export const metadata = { title: "Presupuesto" };

const mil = (n: number) => `$${(n / 1e6).toLocaleString("es-PR", { maximumFractionDigits: 1 })} millones`;

function Year({ y, first }: { y: BudgetYear; first: boolean }) {
  const a = y.approved;
  const amended = y.amendments.filter((x) => ["law", "joint_res_approved"].includes(x.status) && x.to);
  const latest = amended.length ? amended[amended.length - 1].to! : null;
  return (
    <section id={`af${y.fy}`} className="space-y-4 scroll-mt-20">
      <h2 className="text-xl font-semibold">Año fiscal {y.label} <span className="text-sm font-normal text-zinc-500">(1 de julio de {y.fy - 1} al 30 de junio de {y.fy})</span></h2>

      {a ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat how="presupuesto" label="Fondo General aprobado" value={a.total ? mil(a.total) : "—"} note={<Link href={`/medidas/${a.id}`} className="underline">{a.ref}</Link>} />
            <Stat label="Cámara" value={a.votes["Cámara"] ? `${a.votes["Cámara"].yes}–${a.votes["Cámara"].no}` : "—"} note={a.votes["Cámara"] ? `a favor–en contra · ${fmtDate(a.votes["Cámara"].date)}` : undefined} />
            <Stat label="Senado" value={a.votes["Senado"] ? `${a.votes["Senado"].yes}–${a.votes["Senado"].no}` : "—"} note={a.votes["Senado"] ? `a favor–en contra · ${fmtDate(a.votes["Senado"].date)}` : undefined} />
            <Stat label="Firmado" value={a.rc ?? "—"} note={[a.signed && fmtDate(a.signed), a.line_veto && "con veto de línea"].filter(Boolean).join(" · ")} />
          </div>

          {(amended.length > 0 || a.line_veto) && (
            <div className="rounded-lg border border-zinc-200 bg-white p-4 text-sm text-zinc-700">
              {a.line_veto && (
                <p>
                  La Gobernadora aplicó un <b>veto de línea</b> el {fmtDate(a.line_veto)}: eliminó o redujo partidas específicas antes de firmar.
                  {a.source_kind?.startsWith("Texto enrolado") && " El desglose de abajo es el que aprobó la Asamblea Legislativa, antes de ese veto."}
                </p>
              )}
              {amended.map((x) => (
                <p key={x.id} className={a.line_veto ? "mt-2" : ""}>
                  Luego se enmendó con <Link href={`/medidas/${x.id}`} className="underline">{x.ref}</Link>
                  {x.from && x.to && <> de {mil(x.from)} a <b>{mil(x.to)}</b></>}
                  {x.rc && ` (${x.rc})`}{x.line_veto && ", también con veto de línea"}.
                </p>
              ))}
              {latest && <p className="mt-2 text-xs text-zinc-500">El desglose por agencia de abajo corresponde al presupuesto original, antes de esas enmiendas.</p>}
            </div>
          )}

          {a.sectors ? (
            <div className="grid gap-4 lg:grid-cols-5">
              <Card className="lg:col-span-2" title="Por sector" sub="Millones de dólares del Fondo General">
                <BarList rows={a.sectors.slice().sort((p, q) => q.total - p.total).map((s) => ({
                  label: s.name, value: Math.round(s.total / 1e6), color: NEUTRAL, note: `${s.agencies.length} partida(s)`,
                }))} />
              </Card>
              <Card className="lg:col-span-3" title="Por agencia" sub={y.compare_to ? `Cambio comparado con el presupuesto aprobado de ${y.compare_to}, cuando la agencia aparece con el mismo nombre (“—” si no aparece). Algunas agencias se reorganizaron entre un año y otro: una diferencia puede deberse a partidas que se movieron, no a un recorte o aumento real.` : undefined}>
                <AgencyTable
                  total={a.total!}
                  compareTo={y.compare_to}
                  rows={a.sectors.flatMap((s) => s.agencies.map((g) => ({ name: g.name, sector: s.name, parent: g.parent, total: g.total, prev: g.prev })))}
                />
              </Card>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">No publicamos el desglose de este año: las partidas del documento no suman exactamente el total aprobado.</p>
          )}
          {a.source && (
            <p className="text-xs text-zinc-500">
              Fuente del desglose: <a href={a.source} className="underline">{a.source_kind}</a> (SUTRA). Comprobado: las partidas suman exactamente {a.total ? mil(a.total) : ""}.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-zinc-700">
          El presupuesto de este año se aprobó en el cuatrienio anterior. Este cuatrienio se presentaron cambios:
        </p>
      )}

      {!a && y.amendments.length > 0 && (
        <ul className="space-y-1 text-sm">
          {y.amendments.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-2">
              <Link href={`/medidas/${x.id}`} className="font-mono text-xs font-semibold underline">{x.ref}</Link>
              {x.from && x.to && <span>de {mil(x.from)} a {mil(x.to)}</span>}
              <StatusBadge status={x.status} label={x.status_label} />
            </li>
          ))}
        </ul>
      )}

      {(y.other.length > 0 || (a && y.amendments.some((x) => !["law", "joint_res_approved"].includes(x.status)))) && (
        <details className="text-sm text-zinc-600">
          <summary className="cursor-pointer">Otras versiones o enmiendas que no se aprobaron</summary>
          <ul className="mt-2 space-y-1">
            {[...y.other.map((o) => ({ ...o, to: o.title_total })), ...(a ? y.amendments.filter((x) => !["law", "joint_res_approved"].includes(x.status)) : [])].map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/medidas/${o.id}`} className="font-mono text-xs font-semibold underline">{o.ref}</Link>
                {o.to && <span>{mil(o.to)}</span>}
                <StatusBadge status={o.status} label={o.status_label} />
              </li>
            ))}
          </ul>
        </details>
      )}
      {!first && <hr className="border-zinc-200" />}
    </section>
  );
}

export default function Page() {
  const years = budget();
  return (
    <div className="space-y-8">
      <PageHeader title="Presupuesto: cuánto aprobó la Legislatura y para qué">
        El presupuesto del Fondo General se aprueba cada año como una <b>resolución conjunta</b>: la Cámara y el Senado la votan y
        la Gobernadora la firma, y puede vetar partidas específicas (veto de línea). Bajo la ley federal PROMESA, la Junta de
        Supervisión Fiscal también tiene que certificarlo. Aquí se muestra lo aprobado en cada etapa, tomado de los documentos
        oficiales en SUTRA (<Link href="/metodologia#presupuesto" className="underline">metodología</Link>). No incluye fondos
        federales ni fondos especiales: solo el Fondo General.
      </PageHeader>
      <nav className="flex flex-wrap gap-2 text-sm">
        {years.map((y) => (
          <a key={y.fy} href={`#af${y.fy}`} className="rounded-full border border-zinc-300 px-3 py-1 hover:bg-zinc-50">Año fiscal {y.label}</a>
        ))}
      </nav>
      {years.map((y, i) => <Year key={y.fy} y={y} first={i === years.length - 1} />)}
    </div>
  );
}
