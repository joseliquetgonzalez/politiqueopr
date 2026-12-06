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
  final_report: boolean;
  municipios: string[]; districts_named: string[]; amounts: number[];
  laws: { key: string; name: string | null; n: number }[];
  similar: { id: string; s: number; tag?: "same" | "template" | "near" }[];
  highlights: { k: HighlightKind; ks: HighlightKind[]; t: string }[];
  committee_refs?: { slug: string; name: string; chamber: string | null; outcome: "reported" | "unfavorable" | "relieved" | "open" | "no_report"; start: string; end: string | null; days: number }[];
  summary?: { synopsis: string; changes?: string[]; affected?: string[]; source: string };
};
export type HighlightKind = "rapida" | "amplia" | "bipartidista" | "renida" | "abstenciones" | "contra_mayoria" | "veto_unanime";
export type DistrictMuni = { m: string; part: boolean };
export type District = { kind: "house" | "senate" | "at_large"; id: string | null; label: string | null; municipios: DistrictMuni[] };
export type Law = {
  key: string; num: number; year: number; name: string | null; n: number; passed: number; became_law: number;
  topics: string[]; parties: Record<string, number>; created_by: string | null; measures: string[]; rank: number;
};
export type Municipio = {
  name: string; slug: string; fips: string; pop: number; poverty: number; income: number; n: number; per10k: number;
  by: Partial<Record<"ley" | "investigacion" | "reconocimiento" | "otra", number>>; passed: number;
  house: { n: number; part: boolean }[]; senate: string[]; reps: string[]; senators: string[];
  authors: { lid: string; n: number; local: boolean }[]; measures: string[];
};
export type Legislator = {
  lid: string; name: string; party: string; position: string; slug: string; chamber: string;
  authored: number; coauthored: number; total: number; passed: number; laws: number; pass_rate: number;
  by_status: Record<string, number>; by_code: Record<string, number>; topics: Record<string, number>;
  actions: Record<string, number>; by_month: Record<string, number>; measures: string[];
  collaborators: { lid: string; count: number }[]; n_collaborators: number; cross_party: number; collab_total: number; group: boolean;
  district: District;
  geo: null | {
    authored: number; local: number; in_district: number | null; in_district_share: number | null;
    top: { m: string; n: number; own: boolean }[]; measures_in_district: string[];
  };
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
  laws_top: Pick<Law, "key" | "name" | "n" | "passed" | "became_law" | "topics" | "parties">[];
  laws_summary: { distinct: number; measures_citing: number; top10_share: number };
  geo: {
    viewBox: [number, number];
    shapes: { name: string; slug: string; path: string; c: [number, number] }[];
    municipios: Omit<Municipio, "measures" | "authors" | "reps" | "senators" | "house">[];
    with_mention: number; bills_with_mention: number; bills: number; district_share_median: number | null;
    census_source: string; district_source: string; district_url: string;
  };
  downloads: { updated: string | null; files: { file: string; rows: number; bytes: number }[] };
  feeds: { n: number; topics: string[]; site: string };
  terms: {
    current: string; month: number; day: number; as_of: string;
    terms: {
      term: string; months: number; complete: boolean; codes: Record<string, number>;
      same_point: TermCounts; full: TermCounts;
      series: Record<"filed" | "bills" | "laws" | "jr" | "veto_express" | "veto_pocket", number[]>;
      topics: { filed: Record<string, number>; laws: Record<string, number> };
    }[];
  };
  committees_summary: { n: number; referrals: number; as_of: string; open: number; open_over_180: number; median_days: number };
  highlights: {
    counts: Partial<Record<HighlightKind, number>>; median_days_to_law: number; p10_days_to_law: number;
    wide_threshold: number; multi_party_share: number; examples: Partial<Record<HighlightKind, string[]>>;
  };
  votes: {
    sheets: number; validated: number; voice: number; rollcalls: number; vote_events: number; unanimous_share: number;
    cohesion: Record<string, number>; pnp_ppd: { both: number; split: number };
    divisive: { mid: string; ev: number; date: string; chamber: string; official: Vote; ref: string; title: string; event: string; by_party: Roll["by_party"] }[];
  };
};

export type TermCounts = { filed: number; bills: number; laws: number; jr: number; veto_express: number; veto_pocket: number; median_days_to_law: number | null };
export type BudgetAgency = { name: string; total: number; parent?: string; prev?: number };
export type BudgetSector = { name: string; total: number; agencies: BudgetAgency[] };
type BudgetRef = { id: string; ref: string; status: string; status_label: string; filed: string; title_total: number | null };
export type BudgetYear = {
  fy: number; label: string; compare_to?: string;
  approved: (BudgetRef & {
    fy: number; total: number | null; votes: Record<string, Vote & { date: string }>; signed: string | null; rc: string | null;
    line_veto: string | null; source?: string; source_kind?: string; sectors?: BudgetSector[];
  }) | null;
  other: BudgetRef[];
  amendments: (Omit<BudgetRef, "title_total"> & { from: number | null; to: number | null; line_veto: string | null; rc: string | null })[];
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

export const budget = () => load<BudgetYear[]>("budget.json");
export type ContractAgency = {
  slug: string; name: string; n: number; total: number; contractors: number; top1_share: number | null; top5_share: number | null;
  retro: number; retro_amt: number; median_late: number | null; amended: number;
  adds: number; grew: import("./contracts").Brief[]; after_expiry: number;
  top: { slug: string; name: string; amt: number; n: number }[]; cats: [string, number][];
  largest: import("./contracts").Brief[]; retro_list: import("./contracts").Brief[]; by_month: Record<string, number>;
};
export type Contracts = {
  source: string; from: string; to: string; n: number; n_live: number; cancelled: number; total: number;
  contractors: number; entities: number; zero_amount: number; amended: number; no_doc: number;
  retro: { n: number; amt: number; days: number; share: number; median_days: number | null; largest: import("./contracts").Brief[] };
  by_month: { m: string; n: number; amt: number }[]; by_cat: [string, number][];
  largest: import("./contracts").Brief[];
  atypical: import("./contracts").Brief[]; corrections: import("./contracts").Brief[];
  top_contractors: { slug: string; name: string; n: number; amt: number; ents: number; shared: number }[];
  most_agencies: { slug: string; name: string; ents: number; amt: number }[];
  agencies: ContractAgency[];
  amendments: {
    marked: number; fetched: number; n: number; adds: number; increased: number; decreased: number; no_change: number;
    orig_of_grew: number; adds_of_grew: number; from_zero: number;
    grew: import("./contracts").Brief[]; grew_ratio: import("./contracts").Brief[];
    after_expiry: { n: number; contracts: number; days: number; amt: number; median_days: number | null; largest: import("./contracts").Brief[] };
    atypical: import("./contracts").Brief[];
  };
};
export const contracts = () => load<Contracts>("contracts.json");
export type Committee = {
  slug: string; name: string; chamber: string; referred: number; measures: number;
  reported: number; unfavorable: number; relieved: number; open: number; no_report: number;
  median_days: number | null; open_over_180: number; codes: Record<string, number>;
  waiting: { id: string; since: string; days: number }[];
  recent: { id: string; date: string; outcome: "reported" | "unfavorable" | "relieved"; days: number }[];
};
export const committees = () => load<Committee[]>("committees.json");
export const committee = (slug: string) => committees().find((c) => c.slug === slug);
export const laws = () => load<Law[]>("laws.json");
let lawByKey: Map<string, Law> | null = null;
export function law(key: string) {
  if (!lawByKey) lawByKey = new Map(laws().map((l) => [l.key, l]));
  return lawByKey.get(key);
}
/** Laws cited by at least two measures get their own page. */
export const lawPages = () => laws().filter((l) => l.n >= 2);
export const municipios = () => load<Municipio[]>("municipios.json");
export function municipio(slug: string) {
  return municipios().find((m) => m.slug === slug);
}
export function municipioByName(name: string) {
  return municipios().find((m) => m.name === name);
}
