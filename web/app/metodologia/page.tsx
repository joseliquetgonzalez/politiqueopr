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

      <section id="fuente" className="scroll-mt-20">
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

      <section id="tipos" className="scroll-mt-20">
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

      <section id="estados" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Estado de una medida</h2>
        <p>El estado se deriva del evento más avanzado registrado en SUTRA, en este orden de prioridad:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li><b>{STATUS.law.label}</b>: existe un evento &ldquo;Ley NNN-AAAA&rdquo;.</li>
          <li><b>{STATUS.joint_res_approved.label}</b>: existe un evento &ldquo;Res. Conj. NN-AAAA&rdquo;.</li>
          <li><b>{STATUS.vetoed.label}</b>: &ldquo;Veto Expreso&rdquo; o &ldquo;Veto de Bolsillo&rdquo;.</li>
          <li><b>{STATUS.withdrawn.label}</b>: &ldquo;Retirada por su Autor&rdquo; o nombramiento retirado.</li>
          <li><b>{STATUS.defeated.label}</b>: derrotada en votación y sin trámite posterior que la reabra (reconsideración, devolución a comisión o aprobación).</li>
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

      <section id="accion" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Tipo de acción</h2>
        <p>
          Los títulos oficiales en Puerto Rico siguen una fórmula (&ldquo;Para enmendar…&rdquo;, &ldquo;Para crear…&rdquo;,
          &ldquo;Para ordenar… una investigación…&rdquo;, &ldquo;Para expresar la felicitación…&rdquo;). El tipo de acción se
          asigna según ese verbo inicial. Es una clasificación automática y transparente; puede haber errores en títulos
          con redacción poco usual (alrededor del 2% queda como &ldquo;Otro&rdquo;).
        </p>
      </section>

      <section id="temas" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Temas</h2>
        <p>
          Cada medida recibe hasta tres temas según palabras clave en su título oficial y, con mayor peso, la comisión a la
          que fue referida (un dato oficial). El primer tema es el &ldquo;tema principal&rdquo; usado en las gráficas.
          Esta clasificación es una aproximación: una medida puede tocar varios temas y las palabras clave no capturan todo
          matiz. El &ldquo;propósito declarado&rdquo; que aparece en cada medida es el texto literal que sigue a &ldquo;a los
          fines de&rdquo; en el título oficial.
        </p>
      </section>

      <section id="colaboracion" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Colaboración</h2>
        <p>
          Dos legisladores colaboran cuando aparecen como autores o coautores de la misma medida. La co-firma es un indicador
          de colaboración formal, distinto del apoyo en votación, que se mide aparte (vea{" "}
          <a className="underline" href="#votos">votos individuales</a>). El partido es el que SUTRA registra para cada legislador.
        </p>
      </section>

      <section id="votos" className="scroll-mt-20">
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

      <section id="leyes" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Leyes que se están cambiando</h2>
        <p>
          Se identifican las leyes que cita cada título oficial, en sus dos formatos: &ldquo;Ley 60-2019&rdquo; y
          &ldquo;Ley Núm. 54 de 15 de agosto de 1989&rdquo; (ambas se agrupan como número-año). El nombre de cada ley es el
          que aparece en los propios títulos después de &ldquo;conocida como&rdquo;; cuando distintos títulos usan nombres
          distintos, se muestra el más frecuente. Citar una ley casi siempre significa enmendarla, pero algunas medidas solo
          la mencionan como referencia. Actualmente {st.laws_summary.distinct.toLocaleString("es-PR")} leyes distintas son
          citadas por {st.laws_summary.measures_citing.toLocaleString("es-PR")} medidas.
        </p>
      </section>

      <section id="comisiones" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Comisiones</h2>
        <p>
          Cada evento &ldquo;Referido a Comisión(es)&rdquo; en SUTRA abre un referido por cada comisión nombrada, en la cámara
          donde está la medida en ese momento (las comisiones se separan por cámara aunque tengan el mismo nombre). El referido
          se cierra con el primer evento posterior en esa cámara que nombra a esa comisión y es un informe que recomienda
          aprobar, un informe final, un informe que no recomienda aprobar, o un relevo de la comisión. Los informes parciales
          no cierran el referido. Si no hay cierre, el referido sigue &ldquo;esperando&rdquo; mientras la medida esté en
          comisión en esa cámara; si la medida siguió su curso o terminó por otra vía, cuenta como &ldquo;sin informe
          propio&rdquo;. El tiempo típico es la mediana de días entre referido e informe (a favor o en contra). Los
          nombramientos se cuentan en el Senado.
        </p>
      </section>

      <section id="cuatrienios" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Comparar cuatrienios</h2>
        <p>
          El cuatrienio anterior (2021-2024) se descargó completo de SUTRA una sola vez, con el mismo programa que el actual. Se
          cuenta por la fecha de cada evento: una ley, cuando aparece el evento &ldquo;Ley N-AAAA&rdquo;; una resolución
          conjunta, cuando aparece &ldquo;Res. Conj.&rdquo;; un veto, con el primer &ldquo;Veto Expreso&rdquo; o &ldquo;Veto de
          Bolsillo&rdquo;. La comparación usa el mismo día del cuatrienio (día 1 = 1 de enero del primer año). Los temas se
          asignan con las mismas reglas en ambos cuatrienios, pero algunas comisiones cambiaron de nombre, lo que puede mover
          un poco la clasificación. De 2021-2024 faltan en SUTRA 66 resoluciones de la Cámara (RC) y una RCC; todos los
          demás tipos están completos.
        </p>
      </section>

      <section id="contratos" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Contratos</h2>
        <p>
          Los contratos vienen del Registro de Contratos de la Oficina de la Contralora (consultacontratos.ocpr.gov.pr), donde
          toda entidad pública tiene que registrarlos. Se descargan cada noche, por mes de otorgamiento, desde el 1 de enero de
          2025. La cuantía es la que la entidad registró como &ldquo;cuantía por pagar&rdquo;: el máximo durante toda la
          vigencia, no lo que ya se pagó. En algunos contratos el dinero fluye hacia el gobierno (por ejemplo, cuando una
          agencia arrienda un edificio suyo a una compañía); el campo del Registro para &ldquo;cuantía a recibir&rdquo; viene
          vacío, así que esos contratos no se pueden separar automáticamente. Los contratos rescindidos se cuentan aparte. Un contrato &ldquo;firmado tarde&rdquo; es uno otorgado más de 30 días después de
          la fecha en que, según el propio registro, comenzó su vigencia. El registro no publica un identificador de cada
          contratista, así que se agrupan por nombre, sin distinguir mayúsculas, acentos ni puntuación: dos personas o
          compañías con exactamente el mismo nombre aparecerían juntas, y una misma compañía escrita de forma distinta
          aparecería separada. Cuando un contrato tiene varios contratistas, la cuantía completa aparece en la página de cada
          uno (los totales generales cuentan cada contrato una sola vez). La Contralora indica que la exactitud de cada
          registro es responsabilidad de la entidad que lo entró.
        </p>
        <p className="mt-2">
          <b>Errores de registro.</b> Cuando comparamos una cuantía con el documento firmado y no coincide, usamos la del
          documento, lo indicamos en el contrato y dejamos constancia en un archivo público de correcciones (con la página del
          documento). Por ejemplo, el Registro inscribió un contrato del Departamento de la Familia por $4,000,000,000; el
          documento dice $4,000,000.00. Una cuantía se marca como <b>atípica</b> si es de $100 millones o más y al menos 10,000
          veces la mediana de los contratos de la misma entidad para el mismo servicio (o de toda la entidad, si hay menos de
          cinco). Las atípicas no se eliminan ni se cambian: se marcan para que se verifiquen.
        </p>
        <p className="mt-2">
          <b>Enmiendas.</b> Cada enmienda se registra aparte, con su propia fecha, vigencia, documento y la cuantía que añade
          (o resta); muchas son extensiones de tiempo sin cambio de dinero. Se consultan para todo contrato que el Registro marca
          como enmendado, empezando por los de mayor cuantía, y se vuelven a consultar cada {45} días por si hay enmiendas nuevas.
          El cambio neto es la suma de las enmiendas no rescindidas. Las cuantías generales del sitio siguen siendo las
          originales; el efecto de las enmiendas se muestra aparte. Una enmienda está &ldquo;otorgada después de vencer&rdquo; si
          su fecha de otorgamiento es más de 30 días posterior a la fecha de fin del contrato, contando las extensiones de
          enmiendas anteriores. Limitaciones: solo se incluyen enmiendas a contratos otorgados desde 2025 (no las enmiendas
          recientes a contratos más viejos), y alguna entidad podría registrar en una enmienda el total nuevo en lugar del
          cambio: verifique el documento antes de sacar conclusiones.
        </p>
      </section>

      <section id="presupuesto" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Presupuesto</h2>
        <p>
          Se identifican las resoluciones conjuntas que asignan el Fondo General para los &ldquo;gastos ordinarios de
          funcionamiento&rdquo; del gobierno de un año fiscal, y las que luego enmiendan ese presupuesto. Los votos, la firma y
          el veto de línea salen de los eventos de cada medida en SUTRA. El desglose por sector y agencia se lee de la
          resolución firmada (si el PDF tiene texto) o, si es una imagen escaneada, del texto enrolado que aprobaron ambas
          cámaras; en ese caso no refleja el veto de línea. Se usan las líneas &ldquo;Total&rdquo; de cada agencia, y cuando un
          departamento sombrilla solo suma a sus negociados, se cuentan los negociados para no duplicar. El desglose se publica
          solo si la suma de las agencias es <b>exactamente</b> igual al total que declara el documento. El cambio contra el año
          anterior se calcula solo cuando la agencia aparece con el mismo nombre en ambos años. No incluye fondos federales,
          fondos especiales ni las asignaciones aprobadas en otras resoluciones.
        </p>
      </section>

      <section id="municipios" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Municipios y distritos</h2>
        <p>
          Una medida &ldquo;menciona&rdquo; un municipio cuando su título oficial lo nombra. Se excluyen coincidencias que no se
          refieren al municipio: barrios o lugares con el mismo nombre (&ldquo;barrio Florida&rdquo;, &ldquo;Punta Salinas&rdquo;,
          &ldquo;Culebra Alto&rdquo;), &ldquo;Río Grande de Loíza&rdquo; y &ldquo;Ponce de León&rdquo;. También se detectan
          menciones explícitas a un distrito (&ldquo;Distrito Representativo Núm. 13&rdquo;). Los nombramientos no se cuentan.
        </p>
        <p className="mt-2">
          Los distritos y los municipios que los componen provienen de la{" "}
          <a className="underline" href={st.geo.district_url}>{st.geo.district_source}</a>. Algunos municipios están divididos
          entre varios distritos; en ese caso una mención cuenta para todos los distritos que lo comparten. La población, la
          pobreza y el ingreso provienen de {st.geo.census_source}.
        </p>
        <p className="mt-2 text-sm text-zinc-600">
          Límite importante: las leyes de aplicación general benefician a toda la isla sin nombrar lugares, así que este
          análisis mide la atención <i>explícita</i> a lugares específicos, no el impacto total. Para cada legislador se usan
          solo las medidas que radicó como autor principal. Una medida cuenta como &ldquo;de su distrito&rdquo; si nombra al
          menos un municipio del distrito (aunque nombre otros) o al distrito mismo; los municipios divididos entre varios
          distritos, como San Juan, Bayamón o Ponce, cuentan para todos ellos. En municipios muy pequeños (Culebra, con unos
          1,300 habitantes) las cifras por habitante varían mucho con pocas medidas, y el Censo las estima con mayor margen de error.
        </p>
      </section>

      <section id="similares" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Medidas parecidas</h2>
        <p>
          Se comparan las palabras de los títulos oficiales con una técnica estándar de recuperación de información (TF-IDF y
          similitud de coseno): pesan más las palabras poco comunes que dos títulos comparten, como el nombre de un programa
          o la ley que enmiendan, y menos las fórmulas que se repiten en todas las medidas (&ldquo;para enmendar el
          Artículo…&rdquo;). &ldquo;Mismo título&rdquo; suele indicar la misma propuesta radicada en ambos cuerpos o radicada de
          nuevo; &ldquo;misma plantilla&rdquo;, títulos iguales salvo el lugar, la fecha o un número (por ejemplo, la misma
          investigación para distintas regiones). No se comparan nombramientos ni felicitaciones. Es una comparación de redacción, no de contenido
          legal: dos títulos parecidos pueden proponer cambios distintos.
        </p>
      </section>

      <section id="destacados" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Fuera de lo común</h2>
        <p>Una medida se marca cuando cumple una condición verificable, siempre comparada con el resto del cuatrienio:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li><b>Entre las leyes más rápidas</b>: se convirtió en ley en {st.highlights.p10_days_to_law} días o menos (el 10% más rápido; la mediana es {st.highlights.median_days_to_law} días).</li>
          <li><b>Toca muchas leyes a la vez</b>: su título cita {st.highlights.wide_threshold} o más leyes distintas (menos del 3% de los proyectos).</li>
          <li><b>Autores de distintos partidos</b>: proyecto o resolución conjunta cuyos autores y coautores incluyen miembros de al menos dos partidos (no cuenta a independientes) ({(st.highlights.multi_party_share * 100).toFixed(0)}% de los proyectos).</li>
          <li><b>Votación reñida</b>: una diferencia de 3 votos o menos entre votos a favor y en contra.</li>
          <li><b>Derrotada con más votos a favor</b>: más votos a favor que en contra, pero el evento oficial la registra como derrotada porque no alcanzó los votos requeridos. Si luego fue reconsiderada y aprobada, se indica.</li>
          <li><b>No salió como votó la delegación más grande</b>: según la hoja de votación verificada, más de la mitad de los miembros presentes de la delegación más grande votó en un sentido y el resultado oficial fue el contrario. Cuando la mayoría de esa delegación se abstuvo, se dice así.</li>
          <li><b>Vetada sin votos en contra</b>: vetada a pesar de no tener votos en contra en ninguna de sus votaciones registradas.</li>
        </ul>
        <p className="mt-2 text-sm text-zinc-600">
          Estas marcas describen hechos del trámite; no son juicios sobre la calidad o el impacto de la medida. Cada marca
          muestra en la página de la medida el dato exacto que la justifica.
        </p>
      </section>

      <section id="alcance" className="scroll-mt-20">
        <h2 className="mb-2 text-xl font-semibold">Alcance de una medida</h2>
        <p>
          El sitio no estima el &ldquo;impacto&rdquo; de una medida, porque eso requiere juicios que los datos no pueden
          sostener. En su lugar muestra hechos que indican su alcance: si crea una ley nueva o enmienda una existente, qué
          leyes cita y cuántas otras medidas buscan cambiar esas mismas leyes, si nombra lugares específicos o es de
          aplicación general, y las cantidades de dinero que aparecen en su título.
        </p>
      </section>

      <section id="limitaciones" className="scroll-mt-20">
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
