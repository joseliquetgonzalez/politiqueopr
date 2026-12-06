import Link from "next/link";
import { measures, stats } from "@/lib/data";
import { funnel, BILLS } from "@/lib/analysis";
import { PageHeader } from "@/components/ui";
import { num } from "@/lib/labels";

export const metadata = {
  title: "Cómo funciona la Legislatura",
  description: "Qué hacen los representantes y senadores de Puerto Rico y el camino de un proyecto hasta convertirse en ley, con las cifras de este cuatrienio.",
};

/** Seats per the Constitution, Art. III §2-3 (base composition, before any minority seats under §7). */
const CHAMBERS = [
  { name: "Cámara de Representantes", short: "Cámara", district: 40, at: 11, districtNote: "40 distritos, uno por distrito", majority: 26, twoThirds: 34 },
  { name: "Senado", short: "Senado", district: 16, at: 11, districtNote: "8 distritos, dos por distrito", majority: 14, twoThirds: 18 },
];

function Seats({ district, at }: { district: number; at: number }) {
  return (
    <div className="flex flex-wrap gap-1" aria-hidden>
      {Array.from({ length: district }, (_, i) => <span key={`d${i}`} className="h-3 w-3 rounded-full bg-[#338ced]" />)}
      {Array.from({ length: at }, (_, i) => <span key={`a${i}`} className="h-3 w-3 rounded-full bg-[#0e3d7e]" />)}
    </div>
  );
}

export default function Page() {
  const st = stats();
  const ms = measures();
  const bills = ms.filter((m) => BILLS.has(m.code));
  const f = funnel(bills);
  const ev = (re: RegExp) => ms.filter((m) => m.events.some((e) => re.test(e.name))).length;
  const pocket = ev(/^Veto de Bolsillo/i);
  const express = ev(/^Veto Expreso/i);
  const conference = ev(/Comit[ée] de Conferencia|Comisi[óo]n de Conferencia/i);
  const concur = ev(/^Cuerpo de Origen (no )?concurre/i);
  const cs = st.committees_summary;
  const codes = st.codes;
  const per100 = (n: number) => Math.round((100 * n) / f.filed);

  const steps = [
    {
      who: "Un legislador o legisladora",
      title: "Radica la medida",
      text: "La presenta en su cuerpo y recibe un número: P. de la C. 123 si nace en la Cámara, P. del S. 123 si nace en el Senado. Otros legisladores pueden unirse como coautores.",
      n: f.filed, nLabel: "proyectos de ley radicados este cuatrienio", href: "/medidas?code=PC",
    },
    {
      who: "Una o varias comisiones",
      title: "La estudian",
      text: "En la sesión se lee por primera vez y se refiere a comisiones, que pueden celebrar vistas públicas, pedir opiniones a agencias y expertos, y rendir un informe que recomienda aprobarla (con o sin enmiendas) o no aprobarla. Muchas medidas se quedan aquí sin informe: es donde más proyectos se detienen.",
      n: f.reported, nLabel: `con informe de comisión (${per100(f.reported)} de cada 100). La espera mediana de un referido es ${cs.median_days} días`, href: "/comisiones",
    },
    {
      who: "Todo el cuerpo",
      title: "La debaten y votan",
      text: "Si se incluye en el calendario de órdenes del día, se discute en el pleno, se le pueden hacer enmiendas y pasa a votación final. Necesita la mayoría del total de miembros: 26 de 51 en la Cámara y 14 de 27 en el Senado.",
      n: f.passedOne, nLabel: `aprobados en al menos un cuerpo (${per100(f.passedOne)} de cada 100)`, href: "/votaciones",
    },
    {
      who: "El otro cuerpo",
      title: "Repite el proceso",
      text: "Pasa al otro cuerpo, que vuelve a referirla a comisión, debatirla y votarla. Si la aprueba con cambios, el cuerpo de origen decide si concurre; si no concurre, un comité de conferencia de ambos cuerpos negocia un texto común que ambos deben aprobar.",
      n: f.passedBoth, nLabel: `aprobados por ambos cuerpos (${per100(f.passedBoth)} de cada 100). ${num(concur)} medidas pasaron por una decisión de concurrencia y ${num(conference)} por conferencia`,
    },
    {
      who: "Gobernador(a)",
      title: "La firma o la veta",
      text: "Tiene 10 días (sin contar domingos) para firmarla o devolverla con sus objeciones (veto expreso). Si no hace nada en ese plazo, se convierte en ley sin su firma. Pero si la Asamblea Legislativa levanta sus sesiones antes de que venza el plazo, solo es ley si la firma dentro de 30 días: si no la firma, muere (veto de bolsillo).",
      n: f.vetoed, nLabel: `proyectos vetados. Entre todas las medidas: ${num(express)} con veto expreso y ${num(pocket)} con veto de bolsillo`, href: "/medidas?status=vetoed",
    },
    {
      who: "Ambos cuerpos (si hay veto)",
      title: "Pueden superar el veto",
      text: "Si dos terceras partes del total de miembros de cada cuerpo la vuelven a aprobar, se convierte en ley de todos modos: 34 de 51 en la Cámara y 18 de 27 en el Senado.",
    },
    {
      who: "Resultado",
      title: "Es ley",
      text: "Recibe un número oficial (por ejemplo, Ley 15-2026) y se publica. En las resoluciones conjuntas el número es Res. Conj. 15-2026.",
      n: f.law, nLabel: `proyectos convertidos en ley (${per100(f.law)} de cada 100). Tardan una mediana de ${st.median_days_to_law} días desde la radicación`, href: "/medidas?status=law",
    },
  ];

  const roles = [
    { title: "Hacen, cambian y derogan leyes", text: "Con proyectos de ley y resoluciones conjuntas. La mayoría de los proyectos enmienda leyes existentes en lugar de crear leyes nuevas.", n: (codes.PC ?? 0) + (codes.PS ?? 0) + (codes.RCC ?? 0) + (codes.RCS ?? 0), nLabel: "proyectos y resoluciones conjuntas", href: "/medidas", link: "Ver medidas" },
    { title: "Aprueban el presupuesto", text: "El Ejecutivo propone y la Asamblea aprueba el presupuesto general cada año, como una resolución conjunta. Todo proyecto para obtener rentas (impuestos) debe nacer en la Cámara. Bajo la ley federal PROMESA, la Junta de Supervisión Fiscal también certifica el presupuesto.", href: "/presupuesto", link: "Ver presupuesto" },
    { title: "Fiscalizan al gobierno", text: "Cada cuerpo puede ordenar investigaciones mediante resoluciones de un solo cuerpo, que no se convierten en ley. También vigilan cómo se gasta el dinero público.", n: st.actions["Investigación"] ?? 0, nLabel: "medidas que ordenan una investigación", href: `/medidas?action=${encodeURIComponent("Investigación")}`, link: "Ver investigaciones" },
    { title: "Confirman nombramientos", text: "El Senado da su consejo y consentimiento a secretarios de gobierno y jueces. El Secretario de Estado y el Contralor requieren además a la Cámara.", n: codes.NM ?? 0, nLabel: "nombramientos sometidos", href: "/medidas?code=NM", link: "Ver nombramientos" },
    { title: "Representan a su distrito", text: "Cada representante de distrito y cada par de senadores de distrito responde a un área geográfica. Los legisladores por acumulación son elegidos por todo Puerto Rico.", href: "/municipios", link: "Ver por municipio" },
    { title: "Pueden residenciar", text: "La Cámara puede acusar a funcionarios como el Gobernador (dos terceras partes) y el Senado los juzga (tres cuartas partes para condenar). La única pena es la separación del cargo." },
  ];

  return (
    <div className="space-y-10">
      <PageHeader title="Cómo funciona la Legislatura">
        Una guía corta para entender lo que hacen los representantes y senadores, y el camino que recorre una medida
        hasta convertirse en ley. Las cifras son de este cuatrienio ({st.cuatrienio}) y se actualizan cada noche.
      </PageHeader>

      <section>
        <h2 className="text-xl font-semibold tracking-tight">Dos cuerpos, 78 legisladores</h2>
        <p className="mt-1 max-w-3xl text-sm text-zinc-600">
          La Asamblea Legislativa tiene dos cuerpos que se eligen cada cuatro años, en las elecciones generales. Una ley
          necesita la aprobación de ambos.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {CHAMBERS.map((c) => (
            <div key={c.name} className="rounded-xl border border-zinc-200 bg-white p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-semibold">{c.name}</h3>
                <span className="text-2xl font-semibold tabular-nums">{c.district + c.at}</span>
              </div>
              <div className="mt-3"><Seats district={c.district} at={c.at} /></div>
              <ul className="mt-3 space-y-1 text-sm text-zinc-600">
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-[#338ced]" /> {c.district} por distrito ({c.districtNote})</li>
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-[#0e3d7e]" /> {c.at} por acumulación (elegidos por todo Puerto Rico)</li>
              </ul>
              <p className="mt-3 text-xs text-zinc-500">Para aprobar una medida: {c.majority} votos. Para superar un veto: {c.twoThirds}.</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Composición según la Constitución (Art. III). Si un partido gana más de dos terceras partes de un cuerpo, la
          Constitución añade escaños por acumulación a los partidos de minoría, y estas cifras cambian.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight">Qué hacen</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => (
            <div key={r.title} className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5">
              <h3 className="font-semibold">{r.title}</h3>
              <p className="mt-1 flex-1 text-sm text-zinc-600">{r.text}</p>
              {r.n != null && <p className="mt-3 text-sm"><b className="tabular-nums">{num(r.n)}</b> <span className="text-zinc-500">{r.nLabel}</span></p>}
              {r.href && <Link href={r.href} className="mt-2 text-sm text-zinc-700 underline">{r.link}</Link>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight">De proyecto a ley</h2>
        <p className="mt-1 max-w-3xl text-sm text-zinc-600">
          El camino de un proyecto de ley. Las resoluciones conjuntas siguen el mismo camino. Las cifras cuentan los
          proyectos de la Cámara y el Senado radicados este cuatrienio y la etapa más avanzada que alcanzaron.
        </p>
        <ol className="mt-5">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
              {i < steps.length - 1 && <span className="absolute left-4 top-9 h-[calc(100%-2.25rem)] w-px bg-zinc-300" aria-hidden />}
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${i === steps.length - 1 ? "bg-[#0aac23] text-white" : "bg-zinc-900 text-white"}`}>{i + 1}</span>
              <div className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white p-4">
                <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{s.who}</div>
                <h3 className="mt-0.5 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-zinc-600">{s.text}</p>
                {s.n != null && (
                  <div className="mt-3">
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full rounded-full bg-[#338ced]" style={{ width: `${Math.max(1, (100 * s.n) / f.filed)}%` }} />
                    </div>
                    <p className="mt-1.5 text-sm">
                      <b className="tabular-nums">{num(s.n)}</b> <span className="text-zinc-500">{s.nLabel}.</span>{" "}
                      {s.href && <Link href={s.href} className="text-zinc-700 underline">Ver</Link>}
                    </p>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight">Otros tipos de medida</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { t: "Resoluciones conjuntas", d: "Tienen fuerza de ley pero suelen ser temporeras, como asignaciones de fondos. El presupuesto es una.", n: (codes.RCC ?? 0) + (codes.RCS ?? 0), c: "RCC" },
            { t: "Resoluciones", d: "De un solo cuerpo: investigaciones, felicitaciones y asuntos internos. No llegan al Gobernador.", n: (codes.RC ?? 0) + (codes.RS ?? 0), c: "RC" },
            { t: "Resoluciones concurrentes", d: "Expresiones de ambos cuerpos, como proponer enmiendas a la Constitución.", n: (codes.RKC ?? 0) + (codes.RKS ?? 0), c: "RKC" },
            { t: "Nombramientos", d: "Designaciones del Ejecutivo que necesitan confirmación.", n: codes.NM ?? 0, c: "NM" },
          ].map((x) => (
            <Link key={x.t} href={`/medidas?code=${x.c}`} className="rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50">
              <div className="text-2xl font-semibold tabular-nums">{num(x.n)}</div>
              <div className="font-medium">{x.t}</div>
              <p className="mt-1 text-sm text-zinc-600">{x.d}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold">Para seguir explorando</h2>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <li><Link href="/legisladores" className="underline">Legisladores</Link>: qué radicó, qué logró y cómo votó cada uno.</li>
          <li><Link href="/comisiones" className="underline">Comisiones</Link>: cuánto tardan y cuántas medidas tienen pendientes.</li>
          <li><Link href="/votaciones" className="underline">Votaciones</Link>: las votaciones más divididas.</li>
          <li><Link href="/presupuesto" className="underline">Presupuesto</Link>: a dónde va el dinero, agencia por agencia.</li>
          <li><Link href="/contratos" className="underline">Contratos</Link>: con quién contrata el gobierno.</li>
          <li><Link href="/metodologia" className="underline">Metodología</Link>: de dónde salen los datos y cómo se verifican.</li>
        </ul>
        <p className="mt-4 text-xs text-zinc-500">
          Fuente de las reglas: Constitución de Puerto Rico, Art. III (§2-3, 7, 17, 19-22), Art. IV §5 y Art. V §8. Las
          cifras salen del trámite oficial en SUTRA.
        </p>
      </section>
    </div>
  );
}
