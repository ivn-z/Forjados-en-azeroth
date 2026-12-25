import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { ConAvisos } from "@/componentes/avisos";
import { Chispas } from "@/componentes/chispas";
import { ConIdiomas } from "@/lib/idioma/cliente";
import { idiomas } from "@/lib/idioma/servidor";
import "@/estilos/base.css";

const texto = localFont({
  src: [
    { path: "../estilos/letras/texto-500.woff2", weight: "500" },
    { path: "../estilos/letras/texto-700.woff2", weight: "700" },
    { path: "../estilos/letras/texto-800.woff2", weight: "800" },
  ],
  variable: "--letra-texto",
});
const titulos = localFont({ src: "../estilos/letras/titulos-700.woff2", weight: "700", variable: "--letra-titulos" });

const NOMBRE = "Forjados en Azeroth";
const LEMA = "Las raids, el banco y el loot de la guild.";
const enVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITIO_URL ?? (enVercel ? `https://${enVercel}` : "http://localhost:3000")),
  title: { default: NOMBRE, template: `%s | ${NOMBRE}` },
  description: LEMA,
  openGraph: { type: "website", siteName: NOMBRE, title: NOMBRE, description: LEMA, locale: "es_AR" },
  twitter: { card: "summary_large_image" },
  // Es la app de una guild: no hace falta que aparezca en los buscadores.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#35214C" };

export default async function Base({ children }: { children: ReactNode }) {
  const { idioma, items } = await idiomas();
  return (
    <html lang={idioma} className={`${texto.variable} ${titulos.variable}`}>
      <body>
        <div className="lugar" aria-hidden="true" />
        <ConIdiomas idioma={idioma} items={items}>
          <ConAvisos>{children}</ConAvisos>
        </ConIdiomas>
        <Chispas />
      </body>
    </html>
  );
}
