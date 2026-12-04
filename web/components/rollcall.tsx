import Link from "next/link";
import { legislator, type Event, type VoteValue } from "@/lib/data";
import { fmtDate, partyColor, partyShort } from "@/lib/labels";

export const VOTE_LABEL: Record<VoteValue, string> = { yes: "A favor", no: "En contra", abstain: "Abstenido", absent: "Ausente" };
const VOTE_COLOR: Record<VoteValue, string> = { yes: "#0aac23", no: "#dc3c3d", abstain: "#fbb315", absent: "#d4d4d8" };
const VOTE_ICON: Record<VoteValue, string> = { yes: "✓", no: "✕", abstain: "–", absent: "○" };
const ORDER: VoteValue[] = ["yes", "no", "abstain", "absent"];

export function methodNote(method: string, voice: boolean) {
  if (voice) return "Votación a viva voz: la hoja oficial no registra posiciones individuales.";
  const src = method.startsWith("ocr") ? "Leído por reconocimiento de texto (OCR) de la hoja escaneada" : "Leído de la hoja de votación oficial";
  const ded = method.endsWith("deduced")
    ? " Algunas marcas «A favor» no eran legibles; se completaron por aritmética, ya que todos los votos en contra, abstenciones y ausencias se leyeron y cuadran con los totales oficiales."
    : "";
  return `${src}; verificado contra los totales oficiales de SUTRA.${ded}`;
}

export function RollCall({ e }: { e: Event }) {
  const v = e.votes!;
  const tot = v.yes + v.no + v.abstain + v.absent;
  const roll = e.roll;
  const doc = e.docs?.[0];
  const groups = roll
    ? ORDER.map((k) => ({
        k,
        people: Object.entries(roll.votes)
          .filter(([, x]) => x === k)
          .map(([lid]) => legislator(lid)!)
          .filter(Boolean)
          .sort((a, b) => a.party.localeCompare(b.party) || a.name.localeCompare(b.name)),
      })).filter((g) => g.people.length)
    : [];
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span>{e.name}</span>
        <span className="shrink-0 text-zinc-500">{fmtDate(e.date)}</span>
      </div>
      <div className="mt-1.5 flex h-3 gap-[2px]">
        {ORDER.map((k) => (v[k] > 0 ? <span key={k} className="first:rounded-l last:rounded-r" style={{ width: `${(100 * v[k]) / tot}%`, background: VOTE_COLOR[k] }} /> : null))}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-zinc-600">
        {ORDER.map((k) => <span key={k}>{VOTE_ICON[k]} {VOTE_LABEL[k]} {v[k]}</span>)}
      </div>

      {roll && !roll.voice && (
        <details className="group mt-2">
          <summary className="cursor-pointer text-xs font-medium text-[#1757ac] hover:underline">Ver cómo votó cada legislador</summary>
          <table className="mt-2 text-xs">
            <thead><tr className="text-left text-zinc-500"><th className="pr-4 font-normal">Partido</th>{ORDER.map((k) => <th key={k} className="pr-4 font-normal">{VOTE_LABEL[k]}</th>)}</tr></thead>
            <tbody>
              {Object.entries(roll.by_party).sort((a, b) => a[0].localeCompare(b[0])).map(([p, c]) => (
                <tr key={p}>
                  <td className="pr-4"><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: partyColor(p) }} />{partyShort(p)}</td>
                  {ORDER.map((k) => <td key={k} className="pr-4 tabular-nums">{c[k] ?? 0}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <div key={g.k}>
                <div className="mb-1 text-xs font-semibold">{VOTE_ICON[g.k]} {VOTE_LABEL[g.k]} ({g.people.length})</div>
                <ul className="space-y-0.5 text-xs">
                  {g.people.map((L) => (
                    <li key={L.lid} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: partyColor(L.party) }} />
                      <Link href={`/legisladores/${L.slug}`} className="hover:underline">{L.name}</Link>
                      <span className="text-zinc-400">{partyShort(L.party)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}
      <p className="mt-1.5 text-[11px] leading-snug text-zinc-500">
        {roll ? methodNote(roll.method, roll.voice) : e.roll_status === "unvalidated" ? "Votos individuales no disponibles: la hoja escaneada no pudo verificarse contra los totales oficiales." : null}{" "}
        {doc && <a href={doc} target="_blank" rel="noreferrer" className="underline">Hoja de votación oficial ↗</a>}
      </p>
    </div>
  );
}
