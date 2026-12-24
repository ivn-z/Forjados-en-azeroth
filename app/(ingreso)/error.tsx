"use client";

import { Titulo } from "@/componentes/muestras";
import { useTextos } from "@/lib/idioma/cliente";

export default function Fallo({ reset }: { error: Error; reset: () => void }) {
  const { t } = useTextos();
  return (
    <Titulo escena="fragua" titulo={t("No se pudo abrir")} bajada={t("Puede ser algo de un momento. Probá de nuevo.")}>
      <button type="button" className="boton caliente" onClick={reset}>{t("Probar de nuevo")}</button>
    </Titulo>
  );
}
