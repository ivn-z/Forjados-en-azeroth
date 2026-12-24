import type { ReactNode } from "react";
import { verComo } from "@/acciones/miembros";
import { BotonAccion } from "@/componentes/accion";
import { Barra } from "@/componentes/barra";
import { FichasDeItems } from "@/componentes/fichas";
import { traductor } from "@/lib/idioma/servidor";
import { sesion } from "@/lib/sesion";

export default async function Guild({ children }: { children: ReactNode }) {
  const [quien, t] = await Promise.all([sesion(), traductor()]);
  return (
    <>
      <Barra nombre={quien.nombre} clase={quien.clase} />
      {quien.previa && (
        <div className="previa" role="status">
          <span>{t(`Vista previa: así ve la app ${quien.nombre}`)}{t(". No se puede modificar nada.")}</span>
          <BotonAccion accion={verComo.bind(null, null)}>Volver a mi vista</BotonAccion>
        </div>
      )}
      <main>{children}</main>
      <FichasDeItems />
    </>
  );
}
