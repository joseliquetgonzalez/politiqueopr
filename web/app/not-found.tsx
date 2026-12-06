import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold">Página no encontrada</h1>
      <p className="mt-2 text-zinc-600">
        Es posible que la dirección haya cambiado. Pruebe el <Link href="/medidas" className="underline">buscador de medidas</Link> o
        vuelva al <Link href="/" className="underline">resumen</Link>.
      </p>
    </div>
  );
}
