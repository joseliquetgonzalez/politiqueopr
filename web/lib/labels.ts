// Shared (client + server) labels and colors.

export const CODE_LABEL: Record<string, string> = {
  PC: "Proyecto de la Cámara",
  PS: "Proyecto del Senado",
  RCC: "Res. Conjunta de la Cámara",
  RCS: "Res. Conjunta del Senado",
  RC: "Resolución de la Cámara",
  RS: "Resolución del Senado",
  RKC: "Res. Concurrente de la Cámara",
  RKS: "Res. Concurrente del Senado",
  NM: "Nombramiento",
};

// Groups that make the numbers comparable for a citizen.
export const CODE_GROUP: Record<string, string> = {
  PC: "Proyectos de ley", PS: "Proyectos de ley",
  RCC: "Resoluciones conjuntas", RCS: "Resoluciones conjuntas",
  RC: "Resoluciones", RS: "Resoluciones",
  RKC: "Resoluciones concurrentes", RKS: "Resoluciones concurrentes",
  NM: "Nombramientos",
};

export type Tone = "good" | "bad" | "progress" | "neutral" | "warn";
export const STATUS: Record<string, { label: string; tone: Tone; order: number; icon: string }> = {
  law: { label: "Convertida en ley", tone: "good", order: 1, icon: "✓" },
  joint_res_approved: { label: "Res. Conjunta aprobada", tone: "good", order: 2, icon: "✓" },
  approved: { label: "Aprobada (resolución)", tone: "good", order: 3, icon: "✓" },
  confirmed: { label: "Confirmado", tone: "good", order: 4, icon: "✓" },
  to_governor: { label: "Enviada al Ejecutivo", tone: "progress", order: 5, icon: "→" },
  passed_both: { label: "Aprobada en ambos cuerpos", tone: "progress", order: 6, icon: "→" },
  passed_one: { label: "Aprobada en un cuerpo", tone: "progress", order: 7, icon: "→" },
  reported: { label: "Con informe de comisión", tone: "progress", order: 8, icon: "→" },
  in_committee: { label: "En comisión", tone: "neutral", order: 9, icon: "•" },
  filed: { label: "Radicada", tone: "neutral", order: 10, icon: "•" },
  pending: { label: "Pendiente de confirmación", tone: "neutral", order: 11, icon: "•" },
  unfavorable: { label: "Informe desfavorable", tone: "warn", order: 12, icon: "!" },
  vetoed: { label: "Vetada", tone: "bad", order: 13, icon: "✕" },
  defeated: { label: "Derrotada", tone: "bad", order: 14, icon: "✕" },
  rejected: { label: "Rechazado", tone: "bad", order: 15, icon: "✕" },
  withdrawn: { label: "Retirada", tone: "neutral", order: 16, icon: "–" },
};

export const TONE_CLASS: Record<Tone, string> = {
  good: "bg-[#e6f6e9] text-[#006c10] ring-[#0aac23]/40",
  bad: "bg-[#fdecec] text-[#a32021] ring-[#dc3c3d]/40",
  warn: "bg-[#fef5e1] text-[#8a5a00] ring-[#fbb315]/50",
  progress: "bg-[#e8f1fd] text-[#1757ac] ring-[#257de0]/30",
  neutral: "bg-zinc-100 text-zinc-700 ring-zinc-300",
};

// Validated categorical slots (dataviz reference palette), mapped by party convention.
export const PARTY_COLOR: Record<string, string> = {
  PNP: "#257de0",
  PPD: "#ec4647",
  PIP: "#008a17",
  PD: "#6a4ce2",
  I: "#f2a600",
  MVC: "#00b894",
};
export const PARTY_NAME: Record<string, string> = {
  PNP: "Partido Nuevo Progresista",
  PPD: "Partido Popular Democrático",
  PIP: "Partido Independentista Puertorriqueño",
  PD: "Proyecto Dignidad",
  MVC: "Movimiento Victoria Ciudadana",
  I: "Independiente",
};
export const partyColor = (p?: string | null) => (p && PARTY_COLOR[p]) || "#9c9c9c";
export const partyShort = (p?: string | null) => (p === "I" ? "Ind." : p || "—");

export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

export function fmtDate(d?: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("-").map(Number);
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${day} ${months[m - 1]} ${y}`;
}
export function fmtMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${months[m - 1]} ${String(y).slice(2)}`;
}
export const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : "—");
export const num = (n: number) => n.toLocaleString("es-PR");

/** Facts that make a measure unusual (see scraper/enrich.py). Neutral wording: facts, not judgments. */
export const HIGHLIGHT: Record<string, { label: string; short: string; explain: string }> = {
  rapida: { label: "Entre las leyes más rápidas", short: "Ley rápida", explain: "Se convirtió en ley más rápido que el 90% de las leyes del cuatrienio." },
  amplia: { label: "Toca muchas leyes a la vez", short: "Muchas leyes", explain: "Cita en su título más leyes distintas que el 97% de los proyectos." },
  bipartidista: { label: "Autores de distintos partidos", short: "Varios partidos", explain: "Entre sus autores y coautores hay miembros de partidos distintos, algo poco común." },
  renida: { label: "Votación reñida", short: "Reñida", explain: "Una votación se decidió por 3 votos o menos." },
  abstenciones: { label: "Derrotada con más votos a favor", short: "Derrotada con más a favor", explain: "Tuvo más votos a favor que en contra, pero no alcanzó los votos requeridos." },
  contra_mayoria: { label: "No salió como votó la delegación más grande", short: "Distinto a la delegación mayor", explain: "La mayoría de los miembros presentes de la delegación más grande votó en un sentido y el resultado fue el contrario." },
  veto_unanime: { label: "Vetada tras aprobarse sin votos en contra", short: "Veto sin oposición", explain: "Ningún legislador votó en contra en sus votaciones registradas, pero el Ejecutivo la vetó." },
};

/** Bars that rank individuals: party is shown as text, never as bar color (red/green are reserved for outcomes). */
export const NEUTRAL = "#8e8e99";

/** What kind of attention a place gets. */
export const BUCKET: Record<string, string> = {
  ley: "Proyectos de ley y resoluciones conjuntas",
  investigacion: "Investigaciones",
  reconocimiento: "Reconocimientos",
  otra: "Otras resoluciones",
};

/** Sequential blue ramp (light → dark) for magnitude, e.g. choropleths. */
export const SEQ = ["#e8f1fd", "#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

export const money = (n: number) =>
  n >= 1e6
    ? `$${(n / 1e6).toLocaleString("es-PR", { maximumFractionDigits: 1 })} millones`
    : `$${n.toLocaleString("es-PR", { maximumFractionDigits: 2 })}`;
