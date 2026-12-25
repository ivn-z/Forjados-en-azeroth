import { redirect } from "next/navigation";
import { PrimerGm } from "@/componentes/ingreso/primer-gm";
import { titulo } from "@/lib/idioma/servidor";
import { leerInfo } from "@/lib/ingreso";

export const generateMetadata = titulo("Primer GM");

export default async function Pagina() {
  const { beta, hay_gm: hayGm } = await leerInfo();
  if (hayGm) {
    redirect("/ingresar");
  }
  return <PrimerGm beta={beta} />;
}
