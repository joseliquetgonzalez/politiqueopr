import { Suspense } from "react";
import ContractorView from "./view";

export const metadata = { title: "Contratista" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-zinc-500">Cargando…</p>}>
      <ContractorView />
    </Suspense>
  );
}
