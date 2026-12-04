export const dynamicParams = false;
import Link from "next/link";
import { notFound } from "next/navigation";
import { measures, measure, legislator } from "@/lib/data";
import { reached, finalVotes, LAWMAKING } from "@/lib/analysis";
import { Card, StatusBadge, PartyDot } from "@/components/ui";
import { RollCall } from "@/components/rollcall";
import { CODE_LABEL, fmtDate, num } from "@/lib/labels";

export function generateStaticParams() {
  return measures().map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: PageProps<"/medidas/[id]">) {
  const m = measure((await params).id);
  return { title: m ? `${m.ref} — ${m.title.slice(0, 80)}` : "Medida" };
}

function Stage({ done, label, date, last }: { done: boolean; label: string; date?: string | null; last?: boolean }) {
  return (
    <li className="relative flex flex-1 flex-col items-center text-center">
      {!last && <span className={`absolute left-1/2 top-[9px] h-0.5 w-full ${done ? "bg-[#257de0]" : "bg-zinc-200"}`} />}
      <span className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-[10px] ring-2 ring-white ${done ? "bg-[#257de0] text-white" : "bg-zinc-200 text-zinc-500"}`}>
        {done ? "✓" : ""}
      </span>
      <span className={`mt-1.5 text-xs ${done ? "font-medium text-zinc-900" : "text-zinc-400"}`}>{label}</span>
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
        <p className="mt-3 max-w-4xl text-lg leading-relaxed text-zinc-800">{m.title}</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-500">
          <span>Radicada el {fmtDate(m.filed)}</span>
          {m.last_action && <span>Último trámite: {m.last_action.name} ({fmtDate(m.last_action.date)})</span>}
          {m.days_to_law != null && <span>{num(m.days_to_law)} días desde radicación hasta ley</span>}
          <a href={m.url} className="underline" target="_blank" rel="noreferrer">Expediente oficial en SUTRA ↗</a>
        </div>
      </div>

      {isLawmaking && (
        <Card title="Progreso">
          <ol className="flex">
            <Stage done label="Radicada" date={m.filed} />
            <Stage done={r.reported || r.passedOne} label="Informe de comisión" date={firstWhere(/informe/i)} />
            <Stage done={r.passedOne} label="Aprobada en un cuerpo" date={firstWhere(/^Aprobad.*Votación Final/i)} />
            <Stage done={r.passedBoth || r.law || r.vetoed} label="Aprobada en ambos" date={firstWhere(/enviado a la gobernadora|enviado al gobernador/i)} />
            <Stage done={r.law} label={r.vetoed ? "Vetada" : "Ley"} date={firstWhere(/^Ley \d|^Res\. ?Conj|veto/i)} last />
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
                {m.purpose && <div><dt className="text-zinc-500">Propósito declarado</dt><dd className="leading-relaxed">{m.purpose}</dd></div>}
                <div><dt className="text-zinc-500">Temas</dt><dd className="flex flex-wrap gap-1.5">{m.topics.map((t) => <Link key={t} href={`/medidas?topic=${encodeURIComponent(t)}`} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs hover:bg-zinc-200">{t}</Link>)}</dd></div>
                {m.laws_referenced.length > 0 && <div><dt className="text-zinc-500">Leyes que menciona</dt><dd>{m.laws_referenced.map((l) => `Ley ${l}`).join(", ")}</dd></div>}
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
          {m.committees.length > 0 && (
            <Card title="Comisiones">
              <ul className="space-y-1 text-sm">{m.committees.map((c) => <li key={c}>{c}</li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
