import type { Metadata } from "next";
import { PedirIngreso } from "@/componentes/ingreso/pedir-ingreso";
import { leerInfo } from "@/lib/ingreso";

const descripcion = "Creá tu cuenta y sumate: las raids, el banco y el loot de la guild.";

export const metadata: Metadata = {
  title: "Pedir ingreso",
  description: descripcion,
  openGraph: { type: "website", siteName: "Forjados en Azeroth", title: "Sumate a Forjados en Azeroth", description: descripcion, locale: "es_AR" },
};

export default async function Pagina() {
  return <PedirIngreso beta={(await leerInfo()).beta} />;
}
