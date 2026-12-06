/** Shared by the contract pages. The shard hash must match scraper/contracts_build.py. */
export const SHARDS = 64;
export function shardOf(slug: string) {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (Math.imul(h, 31) + slug.charCodeAt(i)) >>> 0;
  return h % SHARDS;
}
export const DETAILS = "https://consultacontratos.ocpr.gov.pr/contract/details?contractid=";
export const DOC = "https://consultacontratos.ocpr.gov.pr/contract/downloaddocument?code=";
export const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toLocaleString("es-PR", { maximumFractionDigits: 2 })} mil millones`
  : n >= 1e6 ? `$${(n / 1e6).toLocaleString("es-PR", { maximumFractionDigits: 1 })} millones`
  : `$${Math.round(n).toLocaleString("es-PR")}`;
/** Short form for narrow columns: $1,396.0M · $85K · $900 */
export const usdShort = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toLocaleString("es-PR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M`
  : n >= 1e3 ? `$${Math.round(n / 1e3).toLocaleString("es-PR")}K` : `$${Math.round(n)}`;
/** Compact contract row in the shard files (see contracts_build.py):
 * id, number, entity index, granted, from, to, amount, category index, service, doc, cancelled, amended, days late, n contractors,
 * atypical ratio (0 if not), amount as registered when corrected (0 if not), net change from amendments, amendments */
export type CRow = [number, string, number, string, string | null, string | null, number, number, string, string | null, string | null, number, number, number, number, number, number, ARow[]];
/** letter, id, granted, new end date, change in amount, doc, cancelled (1/0), days after the contract had ended (0 if not),
 * atypical ratio, amount as registered when corrected */
export type ARow = [string, number, string | null, string | null, number, string | null, number, number, number, number];
export type Amendment = { l: string; id: number; grant: string | null; to: string | null; amt: number; doc: string | null; after: number; atyp: number; cancel?: boolean; fix?: number };
export type Brief = {
  id: number; num: string; ent: string; who: string[]; slugs: string[]; grant: string; from: string | null; to: string | null;
  amt: number; cat: string; svc: string; doc: string | null; late: number; amend: boolean;
  /** times the typical comparable contract, when far out of range (see methodology) */
  atyp?: number;
  /** amount corrected against the contract document */
  fix?: { registered: number; source: string };
  /** net change in amount registered by its amendments, and how many */
  adds?: number; nam?: number;
  /** the amendments themselves (contractor pages) */
  ams?: Amendment[];
  /** a single amendment this row is about (lists of amendments) */
  am?: Amendment;
};
export const fromARow = (a: ARow): Amendment => ({ l: a[0], id: a[1], grant: a[2], to: a[3], amt: a[4], doc: a[5], cancel: !!a[6], after: a[7], atyp: a[8], fix: a[9] || undefined });
export const signed = (n: number) => (n < 0 ? `−${usd(-n)}` : `+${usd(n)}`);
