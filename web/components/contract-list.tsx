import Link from "next/link";
import { DETAILS, DOC, usd, signed, type Brief } from "@/lib/contracts";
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
        {c.amend && (c.nam ? (
          <span className={c.adds ? "font-medium text-zinc-700" : ""}>
            {c.nam} enmienda{c.nam === 1 ? "" : "s"}{c.adds ? `: ${signed(c.adds)} → ${usd(c.amt + c.adds)}` : " sin cambio de cuantía"}
          </span>
        ) : <span>Tiene enmiendas</span>)}
        <a href={`${DETAILS}${c.id}`} target="_blank" rel="noreferrer" className="underline">Registro {c.num} ↗</a>
        {c.doc && <a href={`${DOC}${c.doc}`} target="_blank" rel="noreferrer" className="underline">Documento ↗</a>}
      </div>
      {c.am && (
        <div className="mt-1 text-xs text-amber-800">
          Enmienda {c.am.l} otorgada {c.am.grant ? fmtDate(c.am.grant) : "—"}, {c.am.after} días después de que el contrato había vencido
          ({c.to ? fmtDate(c.to) : "—"}) · {c.am.amt ? signed(c.am.amt) : "sin cambio de cuantía"}
          {c.am.to && <> · nueva vigencia hasta {fmtDate(c.am.to)}</>} ·{" "}
          <a href={`${DETAILS}${c.am.id}`} target="_blank" rel="noreferrer" className="underline">Registro ↗</a>
          {c.am.doc && <> · <a href={`${DOC}${c.am.doc}`} target="_blank" rel="noreferrer" className="underline">Documento ↗</a></>}
        </div>
      )}
      {c.ams && c.ams.length > 0 && (
        <details className="mt-1.5 text-xs">
          <summary className="cursor-pointer text-zinc-600">Ver enmiendas</summary>
          <ul className="mt-1 space-y-1 border-l-2 border-zinc-200 pl-3 text-zinc-600">
            {c.ams.map((a) => (
              <li key={a.id} className={a.cancel ? "line-through" : ""}>
                <b>{a.l}</b> · {a.grant ? fmtDate(a.grant) : "—"} · {a.amt ? signed(a.amt) : "sin cambio de cuantía"}
                {a.to && <> · vigencia hasta {fmtDate(a.to)}</>}
                {a.after > 0 && <span className="text-amber-700"> · otorgada {a.after} días después de vencido el contrato</span>}
                {a.atyp > 0 && <span className="text-amber-700"> · cuantía atípica</span>}
                {a.fix && <span className="text-amber-700"> · corregida (el Registro dice {usd(a.fix)})</span>}
                {" · "}<a href={`${DETAILS}${a.id}`} target="_blank" rel="noreferrer" className="underline">Registro ↗</a>
                {a.doc && <> · <a href={`${DOC}${a.doc}`} target="_blank" rel="noreferrer" className="underline">Documento ↗</a></>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export function ContractList({ items, showEnt, showWho }: { items: Brief[]; showEnt?: boolean; showWho?: boolean }) {
  return <ul className="divide-y divide-zinc-100">{items.map((c) => <ContractItem key={c.id} c={c} showEnt={showEnt} showWho={showWho} />)}</ul>;
}
