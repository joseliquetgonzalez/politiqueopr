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
 * atypical ratio (0 if not), amount as registered when corrected (0 if not) */
export type CRow = [number, string, number, string, string | null, string | null, number, number, string, string | null, string | null, number, number, number, number, number];
export type Brief = {
  id: number; num: string; ent: string; who: string[]; slugs: string[]; grant: string; from: string | null; to: string | null;
  amt: number; cat: string; svc: string; doc: string | null; late: number; amend: boolean;
  /** times the typical comparable contract, when far out of range (see methodology) */
  atyp?: number;
  /** amount corrected against the contract document */
  fix?: { registered: number; source: string };
};
