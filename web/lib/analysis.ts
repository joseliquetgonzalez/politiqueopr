import type { Measure } from "./data";

const low = (m: Measure) => m.events.map((e) => e.name.toLowerCase());

export function reached(m: Measure) {
  const ev = low(m);
  const passedC = ev.some((n) => n.includes("votación final") && n.includes("cámara") && n.startsWith("aprobad"));
  const passedS = ev.some((n) => n.includes("votación final") && n.includes("senado") && n.startsWith("aprobad"));
  return {
    reported: ev.some((n) => /informe/.test(n) && !n.startsWith("se retira")),
    passedOne: passedC || passedS,
    passedBoth: passedC && passedS,
    law: m.status === "law" || m.status === "joint_res_approved",
    vetoed: m.status === "vetoed",
  };
}

/** Legislative funnel for bills & joint resolutions (the measures that can become law). */
export function funnel(ms: Measure[]) {
  const f = { filed: 0, reported: 0, passedOne: 0, passedBoth: 0, law: 0, vetoed: 0 };
  for (const m of ms) {
    const r = reached(m);
    f.filed++;
    if (r.reported || r.passedOne) f.reported++;
    if (r.passedOne) f.passedOne++;
    if (r.passedBoth || r.law || r.vetoed) f.passedBoth++;
    if (r.law) f.law++;
    if (r.vetoed) f.vetoed++;
  }
  return f;
}

export const LAWMAKING = new Set(["PC", "PS", "RCC", "RCS"]);
export const BILLS = new Set(["PC", "PS"]);

export function median(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Every event with a recorded vote (final passage, concurrence, conference reports, confirmations, reconsiderations). */
export function finalVotes(m: Measure) {
  return m.events.filter((e) => e.votes);
}
