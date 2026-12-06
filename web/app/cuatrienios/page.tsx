import Link from "next/link";
import { stats, type TermCounts } from "@/lib/data";
import { Card, PageHeader } from "@/components/ui";
import TermLines from "@/components/termlines";
import { fmtDate, num } from "@/lib/labels";

export const metadata = { title: "Comparar cuatrienios" };

const COLORS = ["#257de0", "#8e8e99", "#c9c9cf"];
const ROWS: { key: keyof TermCounts; label: string; note?: string }[] = [
  { key: "filed", label: "Medidas radicadas", note: "todos los tipos" },
  { key: "bills", label: "Proyectos de ley radicados", note: "Cámara y Senado" },
  { key: "laws", label: "Leyes firmadas" },
  { key: "jr", label: "Resoluciones conjuntas firmadas" },
  { key: "veto_express", label: "Vetos expresos" },
  { key: "veto_pocket", label: "Vetos de bolsillo", note: "no firmadas a tiempo" },
  { key: "median_days_to_law", label: "Días típicos hasta ley", note: "mediana, de radicación a firma" },
];

export default function Page() {
  const t = stats().terms;
  const [cur, ...past] = t.terms;
  const fmt = (v: number | null) => (v == null ? "—" : num(v));
  const diff = (a: number | null, b: number | null) => {
    if (a == null || b == null || b === 0) return "";
    const d = Math.round((100 * (a - b)) / b);
    return d === 0 ? "igual" : `${d > 0 ? "+" : "−"}${Math.abs(d)}%`;
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Comparar cuatrienios">
        El cuatrienio actual va por el <b>día {num(t.day)}</b> de 1,461 (mes {t.month} de 48). Para comparar justo, cada cifra
        del cuatrienio anterior se cuenta <b>hasta el mismo día</b> de su propio cuatrienio. Las diferencias describen lo que
        pasó, no sus causas: cambian la composición de la Legislatura, quién gobierna y la agenda de cada época (
        <Link href="/metodologia#cuatrienios" className="underline">metodología</Link>).
      </PageHeader>

      <Card title={`Al día ${num(t.day)} de cada cuatrienio`} sub={`Datos al ${fmtDate(t.as_of)}. La última columna es el cuatrienio anterior completo, como referencia.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200 text-xs text-zinc-500">
              <tr>
                <th className="py-2 pr-3 text-left" />
                <th className="py-2 pr-3 text-right">{cur.term}<div className="font-normal">hasta hoy</div></th>
                {past.map((p) => (
                  <th key={p.term} className="py-2 pr-3 text-right">{p.term}<div className="font-normal">al mismo día</div></th>
                ))}
                {past.length > 0 && <th className="py-2 pr-3 text-right">Diferencia</th>}
                {past.map((p) => (
                  <th key={p.term + "f"} className="py-2 pr-3 text-right text-zinc-400">{p.term}<div className="font-normal">completo</div></th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {ROWS.map((r) => (
                <tr key={r.key}>
                  <td className="py-2 pr-3">{r.label}{r.note && <div className="text-xs text-zinc-500">{r.note}</div>}</td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums">{fmt(cur.same_point[r.key])}</td>
                  {past.map((p) => <td key={p.term} className="py-2 pr-3 text-right tabular-nums">{fmt(p.same_point[r.key])}</td>)}
                  {past.length > 0 && <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">{diff(cur.same_point[r.key], past[0].same_point[r.key])}</td>}
                  {past.map((p) => <td key={p.term + "f"} className="py-2 pr-3 text-right tabular-nums text-zinc-400">{fmt(p.full[r.key])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Mes a mes" sub="Total acumulado desde el inicio de cada cuatrienio. Pase el cursor para comparar el mismo mes.">
        <TermLines metrics={[
          { key: "laws", label: "Leyes firmadas", series: t.terms.map((x, i) => ({ term: x.term, values: x.series.laws, color: COLORS[i], current: i === 0 })) },
          { key: "bills", label: "Proyectos radicados", series: t.terms.map((x, i) => ({ term: x.term, values: x.series.bills, color: COLORS[i], current: i === 0 })) },
          { key: "vetoes", label: "Vetos (expresos y de bolsillo)", series: t.terms.map((x, i) => ({ term: x.term, values: x.series.veto_express.map((v, j) => v + x.series.veto_pocket[j]), color: COLORS[i], current: i === 0 })) },
        ]} />
      </Card>

      <Card title="Temas de los proyectos de ley" sub="Porcentaje de los proyectos radicados que toca cada tema (un proyecto puede tocar varios). Cuatrienio actual hasta hoy; anterior completo.">
        <TopicTable a={cur.topics.filed} b={past[0]?.topics.filed} aLabel={cur.term} bLabel={past[0]?.term} />
      </Card>
    </div>
  );
}

function TopicTable({ a, b, aLabel, bLabel }: { a: Record<string, number>; b?: Record<string, number>; aLabel: string; bLabel?: string }) {
  const ta = Object.values(a).reduce((s, v) => s + v, 0);
  const tb = b ? Object.values(b).reduce((s, v) => s + v, 0) : 0;
  const rows = Object.keys({ ...a, ...b }).filter((k) => k !== "Otros")
    .map((k) => ({ k, pa: (a[k] ?? 0) / ta, pb: b ? (b[k] ?? 0) / tb : 0 }))
    .sort((x, y) => y.pa - x.pa);
  const pct = (v: number) => `${(100 * v).toFixed(1)}%`;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-zinc-200 text-xs text-zinc-500">
          <tr>
            <th className="py-2 pr-3 text-left">Tema</th>
            <th className="py-2 pr-3 text-right">{aLabel}</th>
            {bLabel && <th className="py-2 pr-3 text-right">{bLabel}</th>}
            {bLabel && <th className="py-2 pr-3 text-right">Cambio (puntos)</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((r) => {
            const d = 100 * (r.pa - r.pb);
            return (
              <tr key={r.k}>
                <td className="py-1.5 pr-3">{r.k}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{pct(r.pa)}</td>
                {bLabel && <td className="py-1.5 pr-3 text-right tabular-nums text-zinc-600">{pct(r.pb)}</td>}
                {bLabel && <td className="py-1.5 pr-3 text-right tabular-nums text-zinc-600">{Math.abs(d) < 0.05 ? "—" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}`}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
