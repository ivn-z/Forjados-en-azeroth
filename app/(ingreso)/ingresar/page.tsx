import { redirect } from "next/navigation";
import { Ingresar } from "@/componentes/ingreso/ingresar";
import { leerInfo } from "@/lib/ingreso";
import { sesionSiHay } from "@/lib/sesion";

export default async function Pagina({ searchParams }: PageProps<"/ingresar">) {
  if (await sesionSiHay()) {
    redirect("/raid");
  }
  const { volver } = await searchParams;
  return <Ingresar info={await leerInfo()} volver={typeof volver === "string" ? volver : undefined} />;
}
