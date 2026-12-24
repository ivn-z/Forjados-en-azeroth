import type { Metadata } from "next";
import Link from "next/link";
import { Titulo } from "@/componentes/muestras";
import { traductor } from "@/lib/idioma/servidor";

export const metadata: Metadata = { title: "Sin permiso" };

export default async function Pagina() {
  const t = await traductor();
  return (
    <Titulo escena="fragua" titulo={t("Acá no podés pasar")} bajada={t("No tenés permiso para ver esta página.")}>
      <Link className="boton" href="/raid">{t("Volver a las raids")}</Link>
    </Titulo>
  );
}
