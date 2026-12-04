import { stats } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { STATUS, fmtDate } from "@/lib/labels";

export const metadata = { title: "Metodología" };

export default function Page() {
  const st = stats();
  return (
    <article className="max-w-3xl space-y-8 leading-relaxed text-zinc-800">
      <PageHeader title="Metodología">
        Cómo se obtienen, procesan y presentan los datos. Si encuentra un error, el expediente oficial de cada medida está
        enlazado en su página.
      </PageHeader>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Fuente</h2>
        <p>
          Todos los datos provienen de <a className="underline" href="https://sutra.oslpr.org">SUTRA</a>, el Sistema Único
          de Trámite Legislativo de la Oficina de Servicios Legislativos (OSL). SUTRA es el registro oficial del trámite de
          las medidas en ambos cuerpos e incluye: tipo y número de la medida, título oficial, fecha de radicación, autores y
          coautores (con partido y distrito), comisiones a las que fue referida, cada evento del trámite con su fecha,
          resultados de votaciones finales y los documentos oficiales (textos, informes, leyes).
        </p>
        <p className="mt-2">
          Cuatrienio: {st.cuatrienio}. Última actualización: {fmtDate(st.updated)}. Total de medidas: {st.total.toLocaleString("es-PR")}.
          El sitio del Senado (senado.pr.gov) y el de la Cámara (camara.pr.gov) publican subconjuntos de la misma
          información; SUTRA cubre ambos cuerpos.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Tipos de medida</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Proyectos de ley (PC, PS)</b>: crean, enmiendan o derogan leyes. Requieren aprobación de ambos cuerpos y la firma del Ejecutivo.</li>
          <li><b>Resoluciones conjuntas (RCC, RCS)</b>: tienen fuerza de ley pero suelen ser de vigencia limitada, como asignaciones de fondos.</li>
          <li><b>Resoluciones (RC, RS)</b>: de un solo cuerpo; ordenan investigaciones, expresan felicitaciones o regulan asuntos internos. No se convierten en ley.</li>
          <li><b>Resoluciones concurrentes (RKC, RKS)</b>: expresiones de ambos cuerpos, por ejemplo propuestas de enmienda constitucional.</li>
          <li><b>Nombramientos (NM)</b>: designaciones del Ejecutivo sometidas a confirmación.</li>
        </ul>
        <p className="mt-2 text-sm text-zinc-600">
          Comparar la productividad usando solo el número total de medidas es engañoso: una felicitación y un proyecto
          de reforma cuentan igual. Por eso el sitio separa medidas por tipo y por acción.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Estado de una medida</h2>
        <p>El estado se deriva del evento más avanzado registrado en SUTRA, en este orden de prioridad:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li><b>{STATUS.law.label}</b>: existe un evento &ldquo;Ley NNN-AAAA&rdquo;.</li>
          <li><b>{STATUS.joint_res_approved.label}</b>: existe un evento &ldquo;Res. Conj. NN-AAAA&rdquo;.</li>
          <li><b>{STATUS.vetoed.label}</b>: &ldquo;Veto Expreso&rdquo; o &ldquo;Veto de Bolsillo&rdquo;.</li>
          <li><b>{STATUS.withdrawn.label}</b>: &ldquo;Retirada por su Autor&rdquo; o nombramiento retirado.</li>
          <li><b>{STATUS.defeated.label}</b>: derrotada en votación (y no reconsiderada luego).</li>
          <li><b>{STATUS.approved.label}</b>: resolución de un solo cuerpo aprobada.</li>
          <li><b>{STATUS.to_governor.label}</b>: enviada o notificada al Ejecutivo, pendiente de firma.</li>
          <li><b>Aprobada en uno o ambos cuerpos</b>: evento &ldquo;Aprobado … en Votación Final&rdquo;.</li>
          <li><b>{STATUS.unfavorable.label}</b>: la comisión no recomienda su aprobación.</li>
          <li><b>{STATUS.reported.label}</b>, <b>{STATUS.in_committee.label}</b>, <b>{STATUS.filed.label}</b>: según el último paso alcanzado.</li>
        </ul>
        <p className="mt-2 text-sm text-zinc-600">
          Verificación: el número de leyes de cada año coincide con la numeración oficial (Ley 1 a la última), sin huecos ni duplicados.
        </p>
      </section>

      <section id="accion">
        <h2 className="mb-2 text-xl font-semibold">Tipo de acción</h2>
        <p>
          Los títulos oficiales en Puerto Rico siguen una fórmula (&ldquo;Para enmendar…&rdquo;, &ldquo;Para crear…&rdquo;,
          &ldquo;Para ordenar… una investigación…&rdquo;, &ldquo;Para expresar la felicitación…&rdquo;). El tipo de acción se
          asigna según ese verbo inicial. Es una clasificación automática y transparente; puede haber errores en títulos
          con redacción poco usual (alrededor del 2% queda como &ldquo;Otro&rdquo;).
        </p>
      </section>

      <section id="temas">
        <h2 className="mb-2 text-xl font-semibold">Temas</h2>
        <p>
          Cada medida recibe hasta tres temas según palabras clave en su título oficial y, con mayor peso, la comisión a la
          que fue referida (un dato oficial). El primer tema es el &ldquo;tema principal&rdquo; usado en las gráficas.
          Esta clasificación es una aproximación: una medida puede tocar varios temas y las palabras clave no capturan todo
          matiz. El &ldquo;propósito declarado&rdquo; que aparece en cada medida es el texto literal que sigue a &ldquo;a los
          fines de&rdquo; en el título oficial.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Colaboración</h2>
        <p>
          Dos legisladores colaboran cuando aparecen como autores o coautores de la misma medida. La co-firma es un indicador
          de colaboración formal, distinto del apoyo en votación, que se mide aparte (vea{" "}
          <a className="underline" href="#votos">votos individuales</a>). El partido es el que SUTRA registra para cada legislador.
        </p>
      </section>

      <section id="votos">
        <h2 className="mb-2 text-xl font-semibold">Votos individuales</h2>
        <p>
          SUTRA registra los totales de cada votación (a favor, en contra, abstenidos, ausentes) y adjunta la hoja oficial
          de votación como un documento escaneado. El voto de cada legislador se obtiene de esa hoja:
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Se lee el texto de la hoja (y, si no es legible, se aplica reconocimiento óptico de caracteres).</li>
          <li>Cada nombre se asocia al legislador correspondiente de ese cuerpo.</li>
          <li>
            <b>Verificación:</b> el resultado se acepta solo si los votos individuales suman exactamente los totales
            oficiales de SUTRA. Si algunas marcas «A favor» no eran legibles pero todos los votos en contra, abstenciones y
            ausencias se leyeron y cuadran con los totales, los restantes son «A favor» por aritmética; esto se indica en la
            medida.
          </li>
          <li>Las hojas que no pasan la verificación no se usan: la medida muestra solo los totales oficiales.</li>
        </ol>
        <p className="mt-2">
          Actualmente se verificó el {((100 * st.votes.validated) / st.votes.sheets).toFixed(0)}% de las hojas
          ({st.votes.validated.toLocaleString("es-PR")} de {st.votes.sheets.toLocaleString("es-PR")}). Las confirmaciones a viva voz
          (&ldquo;según regla 47.7&rdquo;) no registran posiciones individuales y se excluyen de las estadísticas personales.
          &ldquo;Contra su partido&rdquo; significa votar distinto a la mayoría de los miembros de su delegación que votaron a favor o
          en contra en esa votación. La asistencia se mide solo en votaciones nominales verificadas.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Limitaciones</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Los datos son tan completos como el registro de SUTRA; puede haber demoras entre un evento y su publicación.</li>
          <li>Las medidas de administración (radicadas a petición del Ejecutivo) aparecen bajo el legislador que las radicó.</li>
          <li>Las comisiones con el mismo nombre en Cámara y Senado se cuentan juntas.</li>
          <li>Las clasificaciones de tema y acción son automáticas; el título oficial y el expediente siempre prevalecen.</li>
        </ul>
      </section>
    </article>
  );
}
