import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrimerGm } from "@/componentes/ingreso/primer-gm";
import { leerInfo } from "@/lib/ingreso";

export const metadata: Metadata = { title: "Primer GM" };

export default async function Pagina() {
  if ((await leerInfo()).hay_gm) {
    redirect("/ingresar");
  }
  return <PrimerGm />;
}
