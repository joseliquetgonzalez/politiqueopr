import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://politiqueopr.com"),
  title: { default: "Politiqueo — Medidas legislativas de Puerto Rico", template: "%s · Politiqueo" },
  description:
    "Seguimiento independiente y basado en datos oficiales de todas las medidas legislativas radicadas en la Asamblea Legislativa de Puerto Rico.",
};

const NAV = [
  ["/", "Resumen"],
  ["/como-funciona", "Cómo funciona"],
  ["/medidas", "Medidas"],
  ["/legisladores", "Legisladores"],
  ["/votaciones", "Votaciones"],
  ["/comisiones", "Comisiones"],
  ["/leyes", "Leyes en revisión"],
  ["/presupuesto", "Presupuesto"],
  ["/contratos", "Contratos"],
  ["/cuatrienios", "Cuatrienios"],
  ["/municipios", "Municipios"],
  ["/temas", "Temas"],
  ["/colaboracion", "Colaboración"],
  ["/metodologia", "Metodología"],
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900">
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight">Politiqueo</span>
              <span className="hidden text-xs text-zinc-500 sm:inline">Capitolio de Puerto Rico, en datos</span>
            </Link>
            <nav className="-mx-4 flex w-[calc(100%+2rem)] gap-x-5 overflow-x-auto whitespace-nowrap px-4 pb-1 text-sm text-zinc-600 [scrollbar-width:none] md:mx-0 md:w-auto md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-zinc-950">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-zinc-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-6 text-xs leading-relaxed text-zinc-500">
            Datos: <a className="underline" href="https://sutra.oslpr.org">SUTRA — Sistema Único de Trámite Legislativo</a>,
            Oficina de Servicios Legislativos de Puerto Rico. Cada medida enlaza a su expediente oficial. Las clasificaciones
            por tema y tipo de acción se derivan automáticamente del título oficial; vea la{" "}
            <Link className="underline" href="/metodologia">metodología</Link>.{" "}
            <Link className="underline" href="/datos">Descargue los datos</Link> o siga los cambios por RSS. Código{" "}
            <a className="underline" href="https://github.com/joseliquetgonzalez/politiqueopr">abierto</a>. Proyecto
            independiente, no afiliado a la Asamblea Legislativa.
          </div>
        </footer>
      </body>
    </html>
  );
}
