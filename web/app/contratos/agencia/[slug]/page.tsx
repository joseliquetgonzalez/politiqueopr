import Link from "next/link";
import { notFound } from "next/navigation";
import { budget, contracts } from "@/lib/data";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarList } from "@/components/charts";
import { ContractList } from "@/components/contract-list";
import { num, NEUTRAL } from "@/lib/labels";
import { signed, usd, usdShort } from "@/lib/contracts";

export const dynamicParams = false;
export function generateStaticParams() {
  return contracts().agencies.map((a) => ({ slug: a.slug }));
}
export async function generateMetadata({ params }: PageProps<"/contratos/agencia/[slug]">) {
  const { slug } = await params;
  const a = contracts().agencies.find((x) => x.slug === slug);
  return { title: a ? `Contratos: ${a.name}` : "Contratos" };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

export default async function Page({ params }: PageProps<"/contratos/agencia/[slug]">) {
  const { slug } = await params;
  const a = contracts().agencies.find((x) => x.slug === slug);
  if (!a) notFound();
  // the same agency in the latest approved General Fund budget, when the names match exactly
  const y = budget().find((b) => b.approved?.sectors);
  const line = y?.approved?.sectors?.flatMap((s) => s.agencies).find((g) => norm(g.name) === norm(a.name));
  return (
    <div className="space-y-6">
      <PageHeader title={a.name}>
        <Link href="/contratos" className="underline">Contratos</Link> registrados por esta entidad en el Registro de Contratos de la Contralora.
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Cuantía registrada" value={usd(a.total)} note={`${num(a.n)} contratos`} />
        <Stat label="Contratistas distintos" value={num(a.contractors)} note={a.top5_share != null ? `los 5 principales: ${Math.round(100 * a.top5_share)}% del dinero` : undefined} />
        <Stat how="contratos" label="Firmados tarde" value={num(a.retro)} note={a.retro ? `más de 30 días después de comenzar · mediana ${a.median_late} días` : "más de 30 días después de comenzar"} />
        {line ? (
          <Stat how="presupuesto" label={`Presupuesto ${y!.label} (Fondo General)`} value={usd(line.total)} note={<Link href={`/presupuesto#af${y!.fy}`} className="underline">ver presupuesto</Link>} />
        ) : (
          <Stat how="contratos" label="Con enmiendas" value={num(a.amended)} note={a.adds ? `${signed(a.adds)} en enmiendas revisadas` : "contratos que luego se enmendaron"} />
        )}
      </div>
      {a.amended > 0 && (
        <p className="text-sm text-zinc-600">
          {num(a.amended)} contratos se enmendaron después de firmarse{a.adds ? <>; sus enmiendas revisadas suman {signed(a.adds)}</> : null}.
          {a.after_expiry > 0 && <> {num(a.after_expiry)} enmiendas se otorgaron más de 30 días después de que el contrato había vencido.</>}
        </p>
      )}
      {line && (
        <p className="text-xs text-zinc-500">
          Los contratos pueden pagarse con fondos federales o especiales, no solo con el Fondo General, y suelen cubrir varios
          años; por eso no deben compararse como si fueran el mismo dinero.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Contratistas principales" sub="Por cuantía registrada">
          <BarList rows={a.top.map((t) => ({ label: t.name, value: t.amt, display: usdShort(t.amt), href: `/contratos/contratista?c=${t.slug}`, color: NEUTRAL, note: `${t.n} contratos` }))} />
        </Card>
        <Card title="Por categoría de servicio">
          <BarList rows={a.cats.map(([c, v]) => ({ label: c, value: v, display: usdShort(v), color: NEUTRAL }))} />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Contratos más grandes">
          <ContractList items={a.largest} showEnt={false} />
        </Card>
        <Card title="Firmados tarde, los más grandes" sub="El contrato dice que comenzó más de 30 días antes de firmarse">
          {a.retro_list.length ? <ContractList items={a.retro_list} showEnt={false} /> : <p className="text-sm text-zinc-500">Ninguno.</p>}
        </Card>
      </div>
      {a.grew.length > 0 && (
        <Card title="Contratos que más crecieron con enmiendas" sub="Aumento neto registrado en sus enmiendas">
          <ContractList items={a.grew} showEnt={false} />
        </Card>
      )}
    </div>
  );
}
