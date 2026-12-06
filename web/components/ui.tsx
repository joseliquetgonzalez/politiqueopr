import { STATUS, TONE_CLASS, partyColor, partyShort, fmtDate, CODE_LABEL } from "@/lib/labels";

export function Card({ title, sub, children, className = "", right }: { title?: string; sub?: React.ReactNode; children: React.ReactNode; className?: string; right?: React.ReactNode }) {
  return (
    <section className={`rounded-xl border border-zinc-200 bg-white p-5 ${className}`}>
      {(title || right) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="font-semibold tracking-tight">{title}</h2>}
            {sub && <p className="mt-0.5 text-sm text-zinc-500">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** `how`: anchor in /metodologia explaining how the figure is computed. */
export function Stat({ label, value, note, how }: { label: string; value: React.ReactNode; note?: React.ReactNode; how?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2 text-sm text-zinc-500">
        <span>{label}</span>
        {how && <a href={`/metodologia#${how}`} title="Cómo se calcula esta cifra" className="shrink-0 rounded-full border border-zinc-300 px-1.5 text-[11px] leading-4 text-zinc-500 hover:bg-zinc-50">?</a>}
      </div>
      <div className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{value}</div>
      {note && <div className="mt-1 text-xs text-zinc-500">{note}</div>}
    </div>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const s = STATUS[status] ?? STATUS.filed;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_CLASS[s.tone]}`}>
      <span aria-hidden>{s.icon}</span>
      {label ?? s.label}
    </span>
  );
}

export function PartyDot({ party }: { party?: string | null }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-zinc-600">
      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: partyColor(party) }} />
      {partyShort(party)}
    </span>
  );
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {children && <div className="mt-2 max-w-3xl text-zinc-600">{children}</div>}
    </div>
  );
}

export type MeasureRow = { id: string; ref: string; code: string; title: string; status: string; status_label: string; date?: string | null; dateLabel?: string; event?: string };

export function MeasureList({ items }: { items: MeasureRow[] }) {
  return (
    <ul className="divide-y divide-zinc-100">
      {items.map((m) => (
        <li key={m.id} className="py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <a href={`/medidas/${m.id}`} className="font-mono font-semibold text-zinc-900 hover:underline">{m.ref}</a>
            <span>{CODE_LABEL[m.code]}</span>
            <StatusBadge status={m.status} label={m.status_label} />
            {m.event && <span className="text-zinc-700">{m.event}</span>}
            {m.date && <span>{m.dateLabel ?? ""} {fmtDate(m.date)}</span>}
          </div>
          <a href={`/medidas/${m.id}`} className="mt-1 line-clamp-2 text-sm text-zinc-700 hover:text-zinc-950">
            {m.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Link to an Atom feed: follow changes in any feed reader, no account needed. */
export function FeedLink({ href, label = "Seguir por RSS" }: { href: string; label?: string }) {
  return (
    <a href={href} title="Recibir cada nueva acción en un lector de RSS (Feedly, Inoreader, NetNewsWire…). No requiere cuenta." className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-2.5 py-0.5 text-xs text-zinc-600 hover:bg-zinc-50">
      <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true"><circle cx="3" cy="13" r="2" fill="currentColor" /><path d="M1 6a9 9 0 0 1 9 9M1 1a14 14 0 0 1 14 14" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      {label}
    </a>
  );
}
