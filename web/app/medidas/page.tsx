import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import Explorer from "./explorer";

export const metadata = { title: "Medidas legislativas" };

export default function Page() {
  return (
    <div>
      <PageHeader title="Medidas legislativas">
        Busque cualquier proyecto, resolución o nombramiento del cuatrienio. Filtre por estado, tema, tipo de acción o
        legislador. Cada medida enlaza a su trámite completo.
      </PageHeader>
      <Suspense fallback={<p className="text-zinc-500">Cargando…</p>}>
        <Explorer />
      </Suspense>
    </div>
  );
}
