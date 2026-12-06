import Link from "next/link";
import { DETAILS, DOC, usd, type Brief } from "@/lib/contracts";
import { fmtDate } from "@/lib/labels";

/** One contract per row, with links to the official record and the public (redacted) document. */
export function ContractItem({ c, showEnt = true, showWho = true }: { c: Brief; showEnt?: boolean; showWho?: boolean }) {
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="min-w-0 text-sm">
          {showWho && (
            <span className="font-medium text-zinc-900">
              {c.who.map((w, i) => (
                <span key={i}>{i > 0 && " · "}{c.slugs[i] ? <Link href={`/contratos/contratista?c=${c.slugs[i]}`} className="hover:underline">{w}</Link> : w}</span>
              ))}
            </span>
          )}
          {showWho && showEnt && <span className="text-zinc-400"> ← </span>}
          {showEnt && <span className="text-zinc-700">{c.ent}</span>}
        </div>
        <div className="shrink-0 font-semibold tabular-nums">{usd(c.amt)}</div>
      </div>
      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-500">
        <span>{c.svc || c.cat}</span>
        <span>Otorgado {fmtDate(c.grant)}</span>
        {c.from && c.to && <span>Vigencia {fmtDate(c.from)} – {fmtDate(c.to)}</span>}
        {c.late > 30 && <span className="text-amber-700">Firmado {c.late} días después de comenzar</span>}
        {!!c.atyp && <Link href="/metodologia#contratos" className="text-amber-700 underline" title="Muy por encima de los contratos comparables de esta entidad. Puede ser correcto o un error al registrarlo: verifique el documento.">Cuantía atípica: {c.atyp.toLocaleString("es-PR")} veces la típica</Link>}
        {c.fix && <span className="text-amber-700" title={c.fix.source}>Cuantía corregida según el documento (el Registro dice {usd(c.fix.registered)})</span>}
        {c.amend && <span>Tiene enmiendas</span>}
        <a href={`${DETAILS}${c.id}`} target="_blank" rel="noreferrer" className="underline">Registro {c.num} ↗</a>
        {c.doc && <a href={`${DOC}${c.doc}`} target="_blank" rel="noreferrer" className="underline">Documento ↗</a>}
      </div>
    </li>
  );
}

export function ContractList({ items, showEnt, showWho }: { items: Brief[]; showEnt?: boolean; showWho?: boolean }) {
  return <ul className="divide-y divide-zinc-100">{items.map((c) => <ContractItem key={c.id} c={c} showEnt={showEnt} showWho={showWho} />)}</ul>;
}
