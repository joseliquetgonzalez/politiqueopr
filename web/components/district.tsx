import Link from "next/link";
import { measure, stats, type Legislator } from "@/lib/data";
import { Card, MeasureList, Stat } from "@/components/ui";
import { PRMap } from "@/components/prmap";
import { BarList } from "@/components/charts";

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Where a legislator's measures point, against the district they were elected to represent. */
export function DistrictSection({ l }: { l: Legislator }) {
  const g = l.geo;
  if (!g || l.group) return null;
  const d = l.district;
  const geo = stats().geo;
  const atLarge = d.kind === "at_large";
  const whole = d.municipios.filter((x) => !x.part).map((x) => slugify(x.m));
  const part = d.municipios.filter((x) => x.part).map((x) => slugify(x.m));
  const localShare = g.authored ? g.local / g.authored : 0;
  const inDistrict = g.measures_in_district.map((id) => measure(id)!).filter(Boolean);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{atLarge ? "Su enfoque geográfico" : "Su distrito"}</h2>
        <p className="text-sm text-zinc-500">
          {atLarge
            ? "Electo por acumulación: representa a todo Puerto Rico. Abajo, los lugares que nombran las medidas que radicó como autor."
            : <>{d.label}. Abajo, cuánto de lo que radicó como autor nombra lugares específicos y cuánto de eso es de su distrito (<Link href="/metodologia#municipios" className="underline">metodología</Link>).</>}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="Medidas que nombran un lugar" value={`${(localShare * 100).toFixed(0)}%`} note={`${g.local} de ${g.authored} medidas como autor`} />
        {!atLarge && (
          <Stat label="De esas, sobre su distrito" value={g.in_district_share != null ? `${(g.in_district_share * 100).toFixed(0)}%` : "—"}
            note={g.in_district != null ? `${g.in_district} de ${g.local} medidas` : "no radicó medidas locales"} />
        )}
        <Stat label="Lugar que más nombra" value={g.top[0]?.m ?? "—"} note={g.top[0] ? `${g.top[0].n} medidas${g.top[0].own ? " · en su distrito" : ""}` : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {!atLarge ? (
          <Card title="Municipios del distrito" sub={d.municipios.map((x) => `${x.m}${x.part ? " (parte)" : ""}`).join(", ")}>
            <PRMap viewBox={geo.viewBox} shapes={geo.shapes} highlight={whole} partial={part} height={230} />
          </Card>
        ) : null}
        <Card title="Lugares que más nombra" sub="Municipios mencionados en las medidas que radicó como autor" className={atLarge ? "lg:col-span-2" : ""}>
          {g.top.length ? (
            <BarList rows={g.top.map((t) => ({ label: `${t.m}${t.own ? " ●" : ""}`, value: t.n, href: `/municipios/${slugify(t.m)}`, color: t.own ? "#257de0" : "#c4c4cc", note: t.own ? "En su distrito" : "Fuera de su distrito" }))} />
          ) : <p className="text-sm text-zinc-500">Ninguna de sus medidas como autor nombra un municipio.</p>}
          {!atLarge && g.top.length > 0 && <p className="mt-3 text-xs text-zinc-500"><span className="text-[#257de0]">●</span> azul: municipio de su distrito · gris: fuera de su distrito</p>}
        </Card>
      </div>
      {!atLarge && inDistrict.length > 0 && (
        <Card title={`Medidas sobre su distrito (${g.in_district})`} sub="Más recientes primero">
          <MeasureList items={inDistrict.slice(0, 10).map((m) => ({ id: m.id, ref: m.ref, code: m.code, title: m.title, status: m.status, status_label: m.status_label, date: m.filed, dateLabel: "Radicada" }))} />
        </Card>
      )}
    </section>
  );
}
