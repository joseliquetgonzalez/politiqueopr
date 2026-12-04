import fs from "node:fs";
import path from "node:path";

export type Vote = { yes: number; no: number; abstain: number; absent: number };
export type VoteValue = "yes" | "no" | "abstain" | "absent";
export type Roll = { method: string; voice: boolean; chamber: string; votes: Record<string, VoteValue>; by_party: Record<string, Partial<Record<VoteValue, number>>> };
export type Event = { name: string; date: string | null; future?: boolean; roll?: Roll; roll_status?: "unvalidated"; votes?: Vote; committees?: string[]; docs?: string[] };
export type Author = { lid: string; name: string; role: "author" | "coauthor"; position: string; party: string; group?: boolean };
export type Measure = {
  id: string; code: string; number: number; ref: string; type: string; chamber: string | null;
  cuatrienio: string; filed: string | null; title: string; authors: Author[]; events: Event[]; url: string;
  status: string; status_label: string; committees: string[]; topics: string[]; action: string;
  purpose: string | null; laws_referenced: string[]; last_action: Event | null; days_to_law: number | null;
  final_report: boolean; summary?: { synopsis: string; changes?: string[]; affected?: string[]; source: string };
};
export type Legislator = {
  lid: string; name: string; party: string; position: string; slug: string; chamber: string;
  authored: number; coauthored: number; total: number; passed: number; laws: number; pass_rate: number;
  by_status: Record<string, number>; by_code: Record<string, number>; topics: Record<string, number>;
  actions: Record<string, number>; by_month: Record<string, number>; measures: string[];
  collaborators: { lid: string; count: number }[]; n_collaborators: number; cross_party: number; collab_total: number; group: boolean;
  voting: null | {
    rollcalls: number; yes: number; no: number; abstain: number; absent: number; attendance: number;
    party_votes: number; dissent: number; dissent_rate: number;
    dissents: { mid: string; ev: number; date: string; vote: VoteValue; party_vote: VoteValue }[];
    closest_other_party: { lid: string; rate: number; n: number }[];
    least_aligned: { lid: string; rate: number; n: number }[];
  };
};
export type Stats = {
  generated_from: string; cuatrienio: string; total: number; status: Record<string, number>;
  codes: Record<string, number>; actions: Record<string, number>;
  by_month: Record<string, { filed?: number; laws?: number }>;
  topic_month: Record<string, Record<string, number>>;
  topics: Record<string, { filed?: number; passed?: number; laws?: number }>;
  laws_referenced: [string, number][]; committees: [string, number][];
  median_days_to_law: number | null; n_laws: number; party_pairs: Record<string, number>;
  edges: { a: string; b: string; w: number; cross: boolean }[];
  recent_laws: string[]; recent_activity: string[]; parties: Record<string, number>; updated: string;
  votes: {
    sheets: number; validated: number; voice: number; rollcalls: number; vote_events: number; unanimous_share: number;
    cohesion: Record<string, number>; pnp_ppd: { both: number; split: number };
    divisive: { mid: string; ev: number; date: string; chamber: string; official: Vote; ref: string; title: string; event: string; by_party: Roll["by_party"] }[];
  };
};

const DIR = path.join(process.cwd(), "data");
const cache: Record<string, unknown> = {};
function load<T>(name: string): T {
  if (!cache[name]) cache[name] = JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8"));
  return cache[name] as T;
}

export const measures = () => load<Measure[]>("measures.json");
export const legislators = () => load<Legislator[]>("legislators.json");
/** Individual legislators (excludes party delegations that file as a group). */
export const people = () => legislators().filter((l) => !l.group);
export const stats = () => load<Stats>("stats.json");

let byId: Map<string, Measure> | null = null;
export function measure(id: string) {
  if (!byId) byId = new Map(measures().map((m) => [m.id, m]));
  return byId.get(id);
}
let legById: Map<string, Legislator> | null = null;
export function legislator(lid: string) {
  if (!legById) legById = new Map(legislators().map((l) => [l.lid, l]));
  return legById.get(lid);
}
export function legislatorBySlug(slug: string) {
  return legislators().find((l) => l.slug === slug);
}
