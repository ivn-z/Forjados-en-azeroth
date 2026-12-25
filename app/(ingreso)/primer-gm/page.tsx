import { redirect } from "next/navigation";
import { PrimerGm } from "@/componentes/ingreso/primer-gm";
import { titulo } from "@/lib/idioma/servidor";
import { leerInfo } from "@/lib/ingreso";

export const generateMetadata = titulo("Primer GM");

export default async function Pagina() {
  if ((await leerInfo()).hay_gm) {
    redirect("/ingresar");
  }
  return <PrimerGm />;
}
