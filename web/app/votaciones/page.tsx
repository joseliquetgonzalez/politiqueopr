import Link from "next/link";
import { people, stats } from "@/lib/data";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarList } from "@/components/charts";
import { fmtDate, num, partyColor, partyShort, PARTY_NAME, NEUTRAL } from "@/lib/labels";

export const metadata = { title: "Votaciones" };

const pct = (x: number, d = 1) => `${(100 * x).toFixed(d)}%`;

export default function Page() {
  const st = stats();
  const v = st.votes;
  const legs = people().filter((l) => l.voting);
  const chambers = ["Senado", "Cámara"] as const;

  return (
    <div className="space-y-6">
      <PageHeader title="Votaciones">
        Cómo vota cada legislador en las votaciones nominales. SUTRA publica los totales de cada votación; el voto
        individual se obtiene de la hoja oficial escaneada y solo se usa cuando cuadra exactamente con esos totales (
        <Link href="/metodologia#votos" className="underline">metodología</Link>).
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Votaciones registradas" value={num(v.vote_events)} note="con totales oficiales en SUTRA" />
        <Stat how="votos" label="Con voto individual verificado" value={pct(v.validated / v.sheets, 0)} note={`${num(v.validated)} de ${num(v.sheets)} hojas · ${num(v.voice)} a viva voz`} />
        <Stat how="votos" label="Aprobadas sin votos en contra" value={pct(v.unanimous_share, 0)} note="de todas las votaciones registradas" />
        <Stat how="votos" label="PNP y PPD votaron distinto" value={pct(v.pnp_ppd.split / v.pnp_ppd.both, 0)} note={`${num(v.pnp_ppd.split)} de ${num(v.pnp_ppd.both)} votaciones (mayoría de cada delegación)`} />
      </div>

      <Card title="Disciplina de partido" sub="% de votos (a favor o en contra) que coinciden con la mayoría de la propia delegación">
        <div className="grid gap-6 md:grid-cols-2">
          {chambers.map((c) => (
            <div key={c}>
              <h3 className="mb-2 text-sm font-medium">{c}</h3>
              <BarList max={100} rows={Object.entries(v.cohesion).filter(([k]) => k.startsWith(c)).map(([k, r]) => {
                const p = k.split("|")[1];
                return { label: PARTY_NAME[p] ?? p, value: Math.round(r * 1000) / 10, color: partyColor(p) };
              }).sort((a, b) => b.value - a.value)} unit="%" />
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-zinc-500">Delegaciones de uno o dos miembros (independientes, PD) aparecen con 100% por definición.</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {chambers.map((c) => {
          const g = legs.filter((l) => l.chamber === c);
          return (
            <Card key={c} title={`Ausencias en votaciones — ${c}`} sub="% de votaciones nominales verificadas en que estuvo ausente (mayor a menor)">
              <BarList unit="%" rows={[...g].sort((a, b) => a.voting!.attendance - b.voting!.attendance).slice(0, 12).map((l) => ({
                label: `${l.name} (${partyShort(l.party)})`, value: Math.round((1 - l.voting!.attendance) * 1000) / 10, href: `/legisladores/${l.slug}`, color: NEUTRAL,
              }))} />
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {chambers.map((c) => {
          const g = legs.filter((l) => l.chamber === c && (l.voting?.party_votes ?? 0) > 50);
          return (
            <Card key={c} title={`Más votos contra su partido — ${c}`} sub="Votos distintos a la mayoría de su delegación">
              <BarList rows={[...g].sort((a, b) => b.voting!.dissent - a.voting!.dissent).slice(0, 12).map((l) => ({
                label: `${l.name} (${partyShort(l.party)})`, value: l.voting!.dissent, href: `/legisladores/${l.slug}`, color: NEUTRAL,
                note: `${pct(l.voting!.dissent_rate)} de ${l.voting!.party_votes} votos`,
              }))} />
            </Card>
          );
        })}
      </div>

      <Card title="Votaciones más reñidas" sub="Menor diferencia entre votos a favor y en contra, con desglose por partido">
        <ul className="divide-y divide-zinc-100">
          {v.divisive.slice(0, 15).map((d) => (
            <li key={`${d.mid}-${d.ev}`} className="py-3">
              <div className="flex flex-wrap items-center gap-x-3 text-xs text-zinc-500">
                <a href={`/medidas/${d.mid}`} className="font-mono font-semibold text-zinc-900 hover:underline">{d.ref}</a>
                <span>{d.event}</span>
                <span>{fmtDate(d.date)}</span>
                <span className="font-medium text-zinc-700">{d.official.yes}–{d.official.no}</span>
              </div>
              <a href={`/medidas/${d.mid}`} className="line-clamp-1 text-sm text-zinc-700 hover:text-zinc-950">{d.title}</a>
              <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-zinc-600">
                {Object.entries(d.by_party).sort((a, b) => a[0].localeCompare(b[0])).map(([p, c]) => (
                  <span key={p} className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ background: partyColor(p) }} />
                    {partyShort(p)}: {c.yes ?? 0} a favor · {c.no ?? 0} en contra{c.abstain ? ` · ${c.abstain} abst.` : ""}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
