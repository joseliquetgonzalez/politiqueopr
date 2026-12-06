import Link from "next/link";
import { contracts } from "@/lib/data";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarList, MonthColumns } from "@/components/charts";
import { ContractList } from "@/components/contract-list";
import { fmtDate, num, NEUTRAL } from "@/lib/labels";
import { usd, usdShort } from "@/lib/contracts";
import ContractorSearch from "./search";

export const metadata = { title: "Contratos del gobierno" };

export default function Page() {
  const d = contracts();
  const big = d.agencies.filter((a) => a.total >= 10e6);
  const concentrated = [...big].filter((a) => a.top1_share != null).sort((a, b) => (b.top1_share ?? 0) - (a.top1_share ?? 0)).slice(0, 15);
  const retroAg = [...d.agencies].filter((a) => a.n >= 50).sort((a, b) => b.retro / b.n - a.retro / a.n).slice(0, 12);
  return (
    <div className="space-y-6">
      <PageHeader title="Contratos del gobierno: quién recibe el dinero">
        Toda agencia, corporación pública y municipio tiene que registrar sus contratos en la Oficina de la Contralora. Aquí están
        todos los registrados desde el {fmtDate(d.from)}, tomados del{" "}
        <a href={d.source} className="underline">Registro de Contratos</a>. Cada contrato enlaza a su registro oficial y, cuando
        está disponible, al documento. Las cuantías son las que la entidad registró (el máximo a pagar durante toda la
        vigencia), no pagos hechos. En algunos contratos, como los arrendamientos de edificios de la Compañía de Fomento
        Industrial, el dinero va de la compañía al gobierno; el Registro no siempre lo distingue (
        <Link href="/metodologia#contratos" className="underline">metodología</Link>).
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat how="contratos" label="Cuantía registrada" value={usd(d.total)} note={`${num(d.n_live)} contratos vigentes o vencidos · ${num(d.cancelled)} rescindidos aparte`} />
        <Stat label="Contratistas distintos" value={num(d.contractors)} note="personas y compañías" />
        <Stat label="Entidades que contratan" value={num(d.entities)} note="agencias, corporaciones y municipios" />
        <Stat how="contratos" label={`Firmados más de ${d.retro.days} días después de comenzar`} value={num(d.retro.n)} note={`${usd(d.retro.amt)} · mediana de ${d.retro.median_days ?? "—"} días tarde`} />
      </div>

      <Card title="Buscar un contratista" sub="Cada persona o compañía tiene una página con todos sus contratos, el total y las entidades que la contrataron.">
        <ContractorSearch />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Cuantía registrada por mes" sub="Millones de dólares, por fecha de otorgamiento">
          <MonthColumns padLeft={46} label="Millones" data={d.by_month.map((m) => ({ month: m.m, value: Math.round(m.amt / 1e6) }))} />
        </Card>
        <Card title="Por categoría de servicio">
          <BarList rows={d.by_cat.slice(0, 12).map(([c, v]) => ({ label: c, value: v, display: usdShort(v), color: NEUTRAL }))} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Entidades que más contratan" sub="Cuantía registrada">
          <BarList rows={d.agencies.slice(0, 15).map((a) => ({ label: a.name, value: a.total, display: usdShort(a.total), href: `/contratos/agencia/${a.slug}`, color: NEUTRAL }))} />
          <p className="mt-3 text-xs text-zinc-500"><Link href="/contratos/agencias" className="underline">Ver las {d.entities} entidades</Link></p>
        </Card>
        <Card title="Contratistas con más dinero" sub="En todas las entidades">
          <BarList rows={d.top_contractors.slice(0, 15).map((c) => ({ label: c.name, value: c.amt, display: usdShort(c.amt), href: `/contratos/contratista?c=${c.slug}`, color: NEUTRAL, note: `${c.n} contratos · ${c.ents} entidades${c.shared ? ` · ${usd(c.shared)} en contratos compartidos` : ""}` }))} />
          <p className="mt-3 text-xs text-zinc-500">Cuando un contrato tiene varios contratistas, la cuantía completa cuenta para cada uno (el registro no dice cómo se reparte). Pase el cursor sobre una barra para ver cuánto es compartido.</p>
        </Card>
      </div>

      <h2 className="pt-2 text-xl font-semibold">Patrones para mirar de cerca</h2>
      <p className="-mt-4 max-w-3xl text-sm text-zinc-600">
        Estos patrones no prueban que algo esté mal: son hechos del registro que la propia Contralora suele señalar en sus
        auditorías. Cada uno enlaza al contrato original para que usted lo revise.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Dinero concentrado en un solo contratista" sub="Entidades con más de $10 millones en contratos: qué parte se llevó su contratista principal">
          <BarList unit="%" max={100} rows={concentrated.map((a) => ({ label: a.name, value: Math.round(100 * (a.top1_share ?? 0)), href: `/contratos/agencia/${a.slug}`, color: NEUTRAL, note: `${a.top[0]?.name}: ${usd(a.top[0]?.amt ?? 0)} de ${usd(a.total)}` }))} />
        </Card>
        <Card title={`Contratos firmados tarde`} sub={`Entidades con 50 o más contratos: porcentaje firmado más de ${d.retro.days} días después de la fecha en que el contrato dice que comenzó`}>
          <BarList unit="%" max={100} rows={retroAg.map((a) => ({ label: a.name, value: Math.round((100 * a.retro) / a.n), href: `/contratos/agencia/${a.slug}`, color: NEUTRAL, note: `${a.retro} de ${a.n} contratos` }))} />
        </Card>
      </div>

      <Card title="Los contratos más grandes firmados tarde" sub="El servicio pudo haber comenzado antes de que existiera el contrato por escrito.">
        <ContractList items={d.retro.largest.slice(0, 15)} />
      </Card>

      {(d.corrections.length > 0 || d.atypical.length > 0) && (
        <Card title="Errores de registro y cuantías atípicas" sub="El Registro depende de lo que cada entidad escribe. Cuando comparamos una cuantía con el documento firmado y no coincide, usamos la del documento y lo indicamos. Las cuantías atípicas se dejan tal cual, pero se marcan para que se verifiquen.">
          <ContractList items={[...d.corrections, ...d.atypical]} />
          <p className="mt-3 text-xs text-zinc-500">
            ¿Encontró otra cuantía que no coincide con su documento?{" "}
            <a href="https://github.com/joseliquetgonzalez/politiqueopr/issues" className="underline">Avísenos</a> con el número de contrato y la página del documento.
          </p>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Los 25 contratos más grandes">
          <ContractList items={d.largest.slice(0, 25)} />
        </Card>
        <Card title="Contratistas en más entidades" sub="Personas o compañías contratadas por muchas agencias o municipios distintos">
          <BarList rows={d.most_agencies.slice(0, 20).map((c) => ({ label: c.name, value: c.ents, href: `/contratos/contratista?c=${c.slug}`, color: NEUTRAL, note: usd(c.amt) }))} />
        </Card>
      </div>
    </div>
  );
}
