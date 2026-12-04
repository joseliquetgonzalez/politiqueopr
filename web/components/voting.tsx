import Link from "next/link";
import { legislator, measure, type Legislator } from "@/lib/data";
import { Card, Stat } from "@/components/ui";
import { VOTE_LABEL } from "@/components/rollcall";
import { fmtDate, num, partyColor, partyShort } from "@/lib/labels";

export function VotingSection({ l, peers }: { l: Legislator; peers: Legislator[] }) {
  const v = l.voting;
  if (!v) return null;
  const withV = peers.filter((p) => p.voting);
  const avgAtt = withV.reduce((s, p) => s + p.voting!.attendance, 0) / withV.length;
  const rankAtt = [...withV].sort((a, b) => b.voting!.attendance - a.voting!.attendance).findIndex((p) => p.lid === l.lid) + 1;
  const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Cómo vota</h2>
        <p className="text-sm text-zinc-500">
          Basado en {num(v.rollcalls)} votaciones nominales verificadas {l.chamber === "Senado" ? "del Senado" : "de la Cámara"} (
          <Link href="/metodologia#votos" className="underline">cómo se obtienen</Link>).
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Asistencia a votaciones" value={pct(v.attendance)} note={`#${rankAtt} de ${withV.length} · promedio del cuerpo ${pct(avgAtt)}`} />
        <Stat label="Votos en contra" value={num(v.no)} note={`${num(v.abstain)} abstenciones · ${num(v.absent)} ausencias`} />
        <Stat label="Contra la mayoría de su partido" value={num(v.dissent)} note={`${pct(v.dissent_rate)} de ${num(v.party_votes)} votos`} />
        <Stat label="A favor" value={pct(v.yes / v.rollcalls)} note={`${num(v.yes)} de ${num(v.rollcalls)} votaciones`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Cuando votó distinto a su partido" sub={`Votaciones en que su voto difirió de la mayoría de la delegación ${partyShort(l.party)}`}>
          {v.dissents.length ? (
            <ul className="divide-y divide-zinc-100 text-sm">
              {v.dissents.slice(0, 12).map((d) => {
                const m = measure(d.mid)!;
                return (
                  <li key={`${d.mid}-${d.ev}`} className="py-2">
                    <div className="flex flex-wrap items-center gap-x-3 text-xs text-zinc-500">
                      <a href={`/medidas/${m.id}`} className="font-mono font-semibold text-zinc-900 hover:underline">{m.ref}</a>
                      <span>{m.events[d.ev].name}</span>
                      <span>{fmtDate(d.date)}</span>
                    </div>
                    <div className="line-clamp-1 text-zinc-700">{m.title}</div>
                    <div className="text-xs">
                      Votó <b>{VOTE_LABEL[d.vote].toLowerCase()}</b>; su partido votó mayoritariamente {VOTE_LABEL[d.party_vote].toLowerCase()}.
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">Siempre votó con la mayoría de su partido en las votaciones verificadas.</p>
          )}
        </Card>
        <Card title="Con quién vota" sub="Solo votaciones divididas (con al menos un voto en contra), porque en las unánimes todos coinciden. Mínimo 25 compartidas.">
          <h3 className="mb-1 text-xs font-medium text-zinc-500">Más coincidencia fuera de su partido</h3>
          <AlignList items={v.closest_other_party} />
          <h3 className="mb-1 mt-4 text-xs font-medium text-zinc-500">Menos coincidencia</h3>
          <AlignList items={v.least_aligned} />
        </Card>
      </div>
    </section>
  );
}

function AlignList({ items }: { items: { lid: string; rate: number; n: number }[] }) {
  if (!items.length) return <p className="text-sm text-zinc-500">—</p>;
  return (
    <ul className="space-y-1 text-sm">
      {items.map((x) => {
        const L = legislator(x.lid)!;
        return (
          <li key={x.lid} className="flex items-center justify-between gap-2" title={`${x.n} votaciones compartidas`}>
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: partyColor(L.party) }} />
              <Link href={`/legisladores/${L.slug}`} className="truncate hover:underline">{L.name}</Link>
            </span>
            <span className="tabular-nums text-zinc-600">{(100 * x.rate).toFixed(0)}%</span>
          </li>
        );
      })}
    </ul>
  );
}
