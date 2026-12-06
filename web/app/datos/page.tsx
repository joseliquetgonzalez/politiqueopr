import Link from "next/link";
import { stats } from "@/lib/data";
import { Card, FeedLink, PageHeader } from "@/components/ui";
import { fmtDate, num } from "@/lib/labels";

export const metadata = { title: "Datos abiertos" };

const ABOUT: Record<string, { title: string; desc: string; how?: string }> = {
  "medidas.csv": { title: "Medidas", desc: "Cada medida del cuatrienio: título oficial, estado, autores, comisiones, leyes que cita, municipios que nombra y enlace a SUTRA." },
  "votaciones.csv": { title: "Votaciones (totales)", desc: "Cada votación registrada en SUTRA con su conteo oficial y el enlace a la hoja de votación. Indica si se verificaron los votos individuales.", how: "#votos" },
  "votos_individuales_camara.csv": { title: "Votos individuales: Cámara", desc: "Un voto por fila: legislador, partido y voto en cada votación nominal verificada. Se une con votaciones.csv por medida, fecha y evento.", how: "#votos" },
  "votos_individuales_senado.csv": { title: "Votos individuales: Senado", desc: "Igual que el anterior, para el Senado.", how: "#votos" },
  "legisladores.csv": { title: "Legisladores", desc: "Partido, cargo, distrito, medidas como autor y coautor, aprobadas, leyes, asistencia y votos en contra." },
  "leyes_citadas.csv": { title: "Leyes en revisión", desc: "Cada ley existente citada en los títulos, cuántas medidas la citan y cuántas ya se aprobaron.", how: "#leyes" },
  "municipios.csv": { title: "Municipios", desc: "Población, pobreza e ingreso (Censo ACS 2019-2023), distritos y cuántas medidas nombran cada municipio.", how: "#municipios" },
  "comisiones.csv": { title: "Comisiones", desc: "Referidos, informes, medidas esperando y tiempo típico de cada comisión.", how: "#comisiones" },
  "presupuesto_agencias.csv": { title: "Presupuesto por agencia", desc: "Asignación del Fondo General por agencia y sector en cada año fiscal, con el monto del año anterior.", how: "#presupuesto" },
};

const slug = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const size = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export default function Page() {
  const d = stats().downloads;
  return (
    <div className="space-y-6">
      <PageHeader title="Datos abiertos">
        Todo lo que muestra Politiqueo se puede descargar y verificar. Los datos vienen de SUTRA, el sistema oficial de la
        Asamblea Legislativa, y se actualizan cada noche. Cada cifra calculada se explica en la{" "}
        <Link href="/metodologia" className="underline">metodología</Link>, y el código que la calcula es{" "}
        <a href="https://github.com/joseliquetgonzalez/politiqueopr" className="underline">abierto</a>. Archivos CSV en
        UTF-8; abren en Excel, Google Sheets o cualquier herramienta de análisis.
      </PageHeader>

      <Card title="Descargas" sub={d.updated ? `Actualizado: ${fmtDate(d.updated)}` : undefined}>
        <ul className="divide-y divide-zinc-100">
          {d.files.map((f) => {
            const a = ABOUT[f.file];
            return (
              <li key={f.file} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-zinc-900">{a?.title ?? f.file}</div>
                  <p className="text-sm text-zinc-600">{a?.desc}</p>
                  <div className="mt-1 text-xs text-zinc-500">
                    {num(f.rows)} filas · {size(f.bytes)}
                    {a?.how && <> · <Link href={`/metodologia${a.how}`} className="underline">cómo se calcula</Link></>}
                  </div>
                </div>
                <a href={`/datos/${f.file}`} download className="shrink-0 rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50">
                  Descargar <span className="font-mono text-xs text-zinc-500">{f.file}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Seguir cambios sin crear cuenta (RSS)" sub="Pegue cualquiera de estos enlaces en un lector de RSS (Feedly, Inoreader, NetNewsWire, Thunderbird) y verá cada nueva acción: radicación, informe, votación, firma. No pedimos correo ni datos personales.">
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <FeedLink href="/feeds/leyes.xml" label="Nuevas leyes" />
            <FeedLink href="/feeds/actividad.xml" label="Toda la actividad" />
          </div>
          <div>
            <div className="mb-1 text-xs text-zinc-500">Por tema</div>
            <div className="flex flex-wrap gap-2">
              {stats().feeds.topics.map((t) => <FeedLink key={t} href={`/feeds/temas/${slug(t)}.xml`} label={t} />)}
            </div>
          </div>
          <p className="text-zinc-600">
            También puede seguir a cada legislador o municipio desde su página (botón &ldquo;Seguir por RSS&rdquo;).
          </p>
        </div>
      </Card>

      <Card title="Uso y cita">
        <div className="space-y-2 text-sm text-zinc-700">
          <p>
            Los registros legislativos son públicos. Los datos calculados por Politiqueo se pueden usar libremente, también con
            fines comerciales, siempre que se cite la fuente (licencia{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/deed.es" className="underline">CC BY 4.0</a>).
          </p>
          <p className="rounded-md bg-zinc-50 p-3 font-mono text-xs">
            Politiqueo (2026). Datos de la Asamblea Legislativa de Puerto Rico, cuatrienio 2025-2028, a partir de SUTRA. {(process.env.SITE_URL ?? "").replace(/^https?:\/\//, "")}
          </p>
          <p>¿Encontró un error? Cada medida enlaza a su página en SUTRA para comparar con la fuente original.</p>
        </div>
      </Card>
    </div>
  );
}
