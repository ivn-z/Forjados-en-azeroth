import { Enlace } from "@/componentes/enlace";
import { Titulo } from "@/componentes/muestras";
import { titulo, traductor } from "@/lib/idioma/servidor";

export const generateMetadata = titulo("Sin permiso");

export default async function Pagina() {
  const t = await traductor();
  return (
    <Titulo escena="fragua" titulo={t("Acá no podés pasar")} bajada={t("No tenés permiso para ver esta página.")}>
      <Enlace className="boton" href="/raid">{t("Volver a las raids")}</Enlace>
    </Titulo>
  );
}
