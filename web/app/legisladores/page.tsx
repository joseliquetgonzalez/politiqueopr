import { Suspense } from "react";
import { people } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import Table, { type LegRow } from "./table";

export const metadata = { title: "Legisladores" };

export default function Page() {
  const rows: LegRow[] = people().map((l) => ({
    slug: l.slug, name: l.name, party: l.party, position: l.position, chamber: l.chamber,
    authored: l.authored, coauthored: l.coauthored, total: l.total, laws: l.laws, passed: l.passed,
    pass_rate: l.pass_rate, n_collaborators: l.n_collaborators, cross_party: l.cross_party,
    bills: (l.by_code.PC ?? 0) + (l.by_code.PS ?? 0),
    ceremonial: l.actions["Felicitación / Reconocimiento"] ?? 0,
    investigations: l.actions["Investigación"] ?? 0,
    attendance: l.voting?.attendance ?? 0,
    votes_no: l.voting?.no ?? 0,
    dissent: l.voting?.dissent ?? 0,
  }));
  return (
    <div>
      <PageHeader title="Legisladores">
        Productividad y efectividad de cada legislador del cuatrienio. &ldquo;Autor&rdquo; es quien radica la medida;
        &ldquo;coautor&rdquo; quien se une a ella. Una medida &ldquo;aprobada&rdquo; es una ley, resolución conjunta o
        resolución aprobada. Haga clic en una columna para ordenar.
      </PageHeader>
      <Suspense>
        <Table rows={rows} />
      </Suspense>
    </div>
  );
}
