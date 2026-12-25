import { Enlace } from "@/componentes/enlace";
import { Titulo } from "@/componentes/muestras";
import { traductor } from "@/lib/idioma/servidor";

export default async function NoEsta() {
  const t = await traductor();
  return (
    <main>
      <Titulo escena="fragua" titulo={t("Esta página no existe")} bajada={t("Puede que el link esté mal escrito o que ya no esté.")}>
        <Enlace className="boton" href="/raid">{t("Volver a las raids")}</Enlace>
      </Titulo>
    </main>
  );
}
