export const dynamicParams = false;
import Link from "next/link";
import { notFound } from "next/navigation";
import { measures, measure, legislator } from "@/lib/data";
import { reached, finalVotes, LAWMAKING } from "@/lib/analysis";
import { Card, StatusBadge, PartyDot } from "@/components/ui";
import { RollCall } from "@/components/rollcall";
import { CODE_LABEL, HIGHLIGHT, fmtDate, money, num } from "@/lib/labels";
import { lawPages, budget } from "@/lib/data";

const LAW_PAGE = () => new Set(lawPages().map((l) => l.key));
const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const SIM_TAG = { same: "Mismo título", template: "Misma plantilla (cambia lugar, fecha o número)", near: "Redacción casi idéntica" } as const;
const simLabel = (s: number, tag?: keyof typeof SIM_TAG) => (tag ? SIM_TAG[tag] : s >= 0.6 ? "Redacción muy parecida" : null);

export function generateStaticParams() {
  return measures().map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: PageProps<"/medidas/[id]">) {
  const m = measure((await params).id);
  return { title: m ? `${m.ref} — ${m.title.slice(0, 80)}` : "Medida" };
}

function Stage({ done, failed, label, date, last }: { done: boolean; failed?: boolean; label: string; date?: string | null; last?: boolean }) {
  return (
    <li className="relative flex flex-1 flex-col items-center text-center">
      {!last && <span className={`absolute left-1/2 top-[9px] h-0.5 w-full ${done ? "bg-[#257de0]" : "bg-zinc-200"}`} />}
      <span className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-[10px] ring-2 ring-white ${failed ? "bg-[#dc3c3d] text-white" : done ? "bg-[#257de0] text-white" : "bg-zinc-200 text-zinc-500"}`}>
        {failed ? "✕" : done ? "✓" : ""}
      </span>
      <span className={`mt-1.5 text-[11px] leading-tight sm:text-xs ${failed ? "font-medium text-[#b42324]" : done ? "font-medium text-zinc-900" : "text-zinc-400"}`}>{label}</span>
      {date && <span className="text-[11px] text-zinc-500">{fmtDate(date)}</span>}
    </li>
  );
}

export default async function Page({ params }: PageProps<"/medidas/[id]">) {
  const m = measure((await params).id);
  if (!m) notFound();
  const r = reached(m);
  const firstWhere = (re: RegExp) => m.events.find((e) => re.test(e.name))?.date;
  const isLawmaking = LAWMAKING.has(m.code);
  const authors = m.authors.filter((a) => a.role === "author");
  const coauthors = m.authors.filter((a) => a.role === "coauthor");
  const votes = finalVotes(m);
  const lawDoc = m.events.find((e) => /^Ley \d|^Res\. ?Conj/i.test(e.name))?.docs?.[0];
  const firstDoc = m.events[0]?.docs?.[0];
  const lawPage = LAW_PAGE();
  const similar = m.similar.map((x) => ({ ...x, m: measure(x.id)! })).filter((x) => x.m);
  const general = LAWMAKING.has(m.code) && m.municipios.length === 0 && m.districts_named.length === 0;
  const budgetYear = budget().find((y) => y.approved?.id === m.id || y.other.some((o) => o.id === m.id) || y.amendments.some((a) => a.id === m.id));

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-500">
          <Link href="/medidas" className="hover:underline">Medidas</Link>
          <span>/</span>
          <span>{CODE_LABEL[m.code]}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-3xl font-bold tracking-tight">{m.ref}</h1>
          <StatusBadge status={m.status} label={m.status_label} />
        </div>
        {m.purpose && (
          <p className="mt-3 max-w-4xl text-lg font-medium leading-relaxed text-zinc-900">
            <span className="text-zinc-500">Propósito declarado: </span>{m.purpose}.
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600">
          <span><span className="text-zinc-400">Tipo:</span> {m.action}</span>
          {m.municipios.length > 0 && <span><span className="text-zinc-400">Lugar:</span> {m.municipios.slice(0, 4).join(", ")}{m.municipios.length > 4 ? ` y ${m.municipios.length - 4} más` : ""}</span>}
          {m.laws.length > 0 && <span><span className="text-zinc-400">Cambia o cita:</span> {m.laws.slice(0, 2).map((l) => l.name ?? `Ley ${l.key}`).join("; ")}{m.laws.length > 2 ? ` y ${m.laws.length - 2} más` : ""}</span>}
        </div>
        {m.title.length > 320 ? (
          <details className="mt-3 max-w-4xl">
            <summary className="cursor-pointer text-sm text-zinc-500">
              <span className="text-zinc-800">{m.title.slice(0, 300).replace(/\s+\S*$/, "")}…</span> <span className="underline">Ver título oficial completo</span>
            </summary>
            <p className="mt-2 leading-relaxed text-zinc-800">{m.title}</p>
          </details>
        ) : (
          <p className={`mt-3 max-w-4xl leading-relaxed text-zinc-800 ${m.purpose ? "text-base" : "text-lg"}`}>{m.purpose && <span className="text-sm text-zinc-500">Título oficial: </span>}{m.title}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-500">
          <span>Radicada el {fmtDate(m.filed)}</span>
          {m.last_action && <span>Último trámite: {m.last_action.name} ({fmtDate(m.last_action.date)})</span>}
          {m.days_to_law != null && <span>{num(m.days_to_law)} días desde radicación hasta ley</span>}
          <a href={m.url} className="underline" target="_blank" rel="noreferrer">Expediente oficial en SUTRA ↗</a>
        </div>
        {budgetYear && (
          <p className="mt-3 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-700">
            Esta medida es parte del presupuesto del año fiscal {budgetYear.label}.{" "}
            <Link href={`/presupuesto#af${budgetYear.fy}`} className="underline">Ver el presupuesto y su desglose por agencia</Link>
          </p>
        )}
      </div>

      {m.highlights.length > 0 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5" aria-label="Datos fuera de lo común">
          <h2 className="font-semibold tracking-tight">Fuera de lo común</h2>
          <p className="mt-0.5 text-sm text-zinc-500">Datos del trámite que no son típicos en este cuatrienio (<Link href="/metodologia#destacados" className="underline">cómo se determina</Link>)</p>
          <ul className="mt-3 space-y-3">
            {m.highlights.map((h) => (
              <li key={h.t} className="text-sm">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  {h.ks.map((k) => (
                    <span key={k} className="inline-block rounded-full border border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700">{HIGHLIGHT[k]?.label ?? k}</span>
                  ))}
                </div>
                <p className="text-zinc-800">{h.t}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isLawmaking && (
        <Card title="Progreso">
          <ol className="flex">
            <Stage done label="Radicada" date={m.filed} />
            <Stage done={r.reported || r.passedOne} label="Informe de comisión" date={firstWhere(/informe/i)} />
            <Stage done={r.passedOne} label="Aprobada en un cuerpo" date={firstWhere(/^Aprobad.*Votación Final/i)} />
            <Stage done={r.passedBoth || r.law || r.vetoed} label="Aprobada en ambos" date={firstWhere(/enviado a la gobernadora|enviado al gobernador/i)} />
            {["defeated", "vetoed", "withdrawn", "unfavorable"].includes(m.status) ? (
              <Stage done failed label={m.status_label} date={firstWhere(/derrotad|veto|retirad|no recomienda/i) ?? m.last_action?.date} last />
            ) : (
              <Stage done={r.law} label={m.code.startsWith("RC") ? "Res. conjunta aprobada" : "Ley"} date={firstWhere(/^Ley \d|^Res\. ?Conj/i)} last />
            )}
          </ol>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="¿Qué propone?" sub={m.summary ? undefined : "Extraído del título oficial de la medida"}>
            {m.summary ? (
              <div className="space-y-3 text-sm leading-relaxed text-zinc-800">
                <p>{m.summary.synopsis}</p>
                {m.summary.changes && (
                  <ul className="list-disc space-y-1 pl-5">{m.summary.changes.map((c) => <li key={c}>{c}</li>)}</ul>
                )}
                <p className="text-xs text-zinc-500">Resumen generado a partir de {m.summary.source}. Verifique siempre con el texto oficial.</p>
              </div>
            ) : (
              <dl className="grid gap-3 text-sm">
                <div><dt className="text-zinc-500">Tipo de acción</dt><dd className="font-medium">{m.action}</dd></div>
                <div><dt className="text-zinc-500">Temas</dt><dd className="flex flex-wrap gap-1.5">{m.topics.map((t) => <Link key={t} href={`/medidas?topic=${encodeURIComponent(t)}`} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs hover:bg-zinc-200">{t}</Link>)}</dd></div>
                {m.laws.length > 0 && (
                  <div>
                    <dt className="text-zinc-500">Leyes que cita</dt>
                    <dd>
                      <ul className="mt-0.5 space-y-1">
                        {m.laws.map((l) => (
                          <li key={l.key}>
                            {lawPage.has(l.key) ? <a href={`/leyes/${l.key}`} className="font-medium underline decoration-zinc-300 hover:decoration-zinc-900">Ley {l.key}</a> : <span className="font-medium">Ley {l.key}</span>}
                            {l.name && <span className="text-zinc-700"> — {l.name}</span>}
                            {l.n > 1 && <span className="text-xs text-zinc-500"> · otras {num(l.n - 1)} medidas de este cuatrienio también la citan</span>}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-zinc-500">Alcance geográfico</dt>
                  <dd>
                    {m.municipios.length > 0 ? (
                      <span className="flex flex-wrap gap-1.5">
                        {m.municipios.map((x) => <a key={x} href={`/municipios/${slugify(x)}`} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs hover:bg-zinc-200">{x}</a>)}
                      </span>
                    ) : m.districts_named.length > 0 ? (
                      <span>{m.districts_named.map((d) => d.startsWith("house:") ? `Distrito Representativo ${d.slice(6)}` : `Distrito Senatorial ${d.slice(7)}`).join(", ")}</span>
                    ) : general ? (
                      <span>De aplicación general: su título no nombra ningún municipio ni distrito.</span>
                    ) : (
                      <span className="text-zinc-500">No nombra lugares específicos.</span>
                    )}
                  </dd>
                </div>
                {m.amounts.length > 0 && (
                  <div>
                    <dt className="text-zinc-500">Cantidades de dinero en el título</dt>
                    <dd>{m.amounts.map(money).join(" · ")}<span className="block text-xs text-zinc-500">Tal como aparecen en el título; pueden incluir desgloses de una misma asignación.</span></dd>
                  </div>
                )}
              </dl>
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              {firstDoc && <a href={firstDoc} className="rounded-md border px-3 py-1.5 hover:bg-zinc-50" target="_blank" rel="noreferrer">Texto radicado ↗</a>}
              {lawDoc && <a href={lawDoc} className="rounded-md border border-[#0aac23] px-3 py-1.5 text-[#006c10] hover:bg-green-50" target="_blank" rel="noreferrer">Texto de la ley ↗</a>}
            </div>
          </Card>

          {votes.length > 0 && (
            <Card title="Votaciones" sub="Totales oficiales de SUTRA y, cuando se pudo verificar, el voto de cada legislador">
              <div className="space-y-5 divide-y divide-zinc-100">
                {votes.map((e, i) => (
                  <div key={i} className={i ? "pt-5" : ""}>
                    <RollCall e={e} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card title={`Trámite (${m.events.length} eventos)`}>
            <ol className="relative space-y-4 border-l border-zinc-200 pl-5">
              {m.events.map((e, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-zinc-300 ring-2 ring-white" />
                  <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
                    <span className="font-medium">{e.name}</span>
                    <span className="text-xs text-zinc-500">{fmtDate(e.date)}</span>
                    {e.future && <span className="text-xs text-[#8a5a00]">fecha futura según SUTRA (programado o posible error de registro)</span>}
                  </div>
                  {e.committees && <div className="text-xs text-zinc-600">{e.committees.join(" · ")}</div>}
                  {e.votes && <div className="text-xs text-zinc-600">Votos: {e.votes.yes} a favor, {e.votes.no} en contra, {e.votes.abstain} abstenidos, {e.votes.absent} ausentes</div>}
                  {e.docs && (
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                      {e.docs.map((d) => <a key={d} href={d} target="_blank" rel="noreferrer" className="text-[#1757ac] underline">{decodeURIComponent(d.split("/").pop()!)}</a>)}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Autores">
            <ul className="space-y-3">
              {[...authors, ...coauthors].map((a) => {
                const L = legislator(a.lid);
                return (
                  <li key={a.lid} className="text-sm">
                    <Link href={L ? `/legisladores/${L.slug}` : "#"} className="font-medium hover:underline">{a.name}</Link>
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <PartyDot party={a.party} /> <span>{a.position}</span>
                    </div>
                    <div className="text-xs text-zinc-500">{a.role === "author" ? "Autor" : "Coautor"}</div>
                  </li>
                );
              })}
              {m.authors.length === 0 && <li className="text-sm text-zinc-500">{m.code === "NM" ? "Nombramiento del Ejecutivo" : "Sin autor registrado en SUTRA"}</li>}
            </ul>
          </Card>
          {similar.length > 0 && (
            <Card title="Medidas parecidas" sub="Por similitud del título oficial">
              <ul className="space-y-3">
                {similar.map((x) => (
                  <li key={x.id} className="text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <a href={`/medidas/${x.id}`} className="font-mono font-semibold text-zinc-900 hover:underline">{x.m.ref}</a>
                      <StatusBadge status={x.m.status} label={x.m.status_label} />
                      {simLabel(x.s, x.tag) && <span className="font-medium text-zinc-700">{simLabel(x.s, x.tag)}</span>}
                    </div>
                    <a href={`/medidas/${x.id}`} className="mt-0.5 line-clamp-2 text-zinc-700 hover:text-zinc-950">{x.m.title}</a>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-zinc-500"><Link href="/metodologia#similares" className="underline">Cómo se calcula</Link></p>
            </Card>
          )}
          {m.committees.length > 0 && (
            <Card title="Comisiones">
              {m.committee_refs?.length ? (
                <ul className="space-y-2 text-sm">
                  {m.committee_refs.map((c) => (
                    <li key={c.slug + c.start}>
                      <Link href={`/comisiones/${c.slug}`} className="hover:underline">{c.name}</Link>
                      <span className="text-zinc-500"> ({c.chamber})</span>
                      <div className="text-xs text-zinc-500">
                        {{ reported: "Informe a favor", unfavorable: "No recomendó aprobarla", relieved: "Relevada de la comisión", open: "Esperando informe", no_report: "Sin informe propio" }[c.outcome]}
                        {c.outcome === "open" ? ` · ${c.days} días desde el referido` : c.end ? ` · ${c.days === 0 ? "el mismo día" : `${c.days} días`}` : ""}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="space-y-1 text-sm">{m.committees.map((c) => <li key={c}>{c}</li>)}</ul>
              )}
              <p className="mt-3 text-xs text-zinc-500"><Link href="/metodologia#comisiones" className="underline">Cómo se calcula</Link></p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
