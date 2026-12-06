import Link from "next/link";
import { contracts } from "@/lib/data";
import { Card, PageHeader } from "@/components/ui";
import { num } from "@/lib/labels";
import { usdShort } from "@/lib/contracts";

export const metadata = { title: "Contratos por entidad" };

export default function Page() {
  const d = contracts();
  return (
    <div className="space-y-6">
      <PageHeader title="Contratos por entidad">
        Las {d.entities} agencias, corporaciones públicas y municipios que registraron contratos. <Link href="/contratos" className="underline">Volver a contratos</Link>.
      </PageHeader>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200 text-xs text-zinc-500">
              <tr>
                <th className="py-2 pr-3 text-left">Entidad</th>
                <th className="py-2 pr-3 text-right">Contratos</th>
                <th className="py-2 pr-3 text-right">Cuantía</th>
                <th className="py-2 pr-3 text-right" title="Parte del dinero que recibió su contratista principal">Contratista principal</th>
                <th className="py-2 pr-3 text-right" title="Firmados más de 30 días después de comenzar">Firmados tarde</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {d.agencies.map((a) => (
                <tr key={a.slug} className="hover:bg-zinc-50">
                  <td className="py-2 pr-3"><Link href={`/contratos/agencia/${a.slug}`} className="hover:underline">{a.name}</Link></td>
                  <td className="py-2 pr-3 text-right tabular-nums">{num(a.n)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{usdShort(a.total)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">{a.top1_share != null ? `${Math.round(100 * a.top1_share)}%` : "—"}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">{a.retro ? `${Math.round((100 * a.retro) / a.n)}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
