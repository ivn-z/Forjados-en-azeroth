import { Enlace } from "../enlace";
import { MISMA_PANTALLA } from "../pasos";
import { Reloj } from "../reloj";
import { queHoraEs } from "@/lib/fechas";

export interface RaidParaElegir {
  id: number;
  raid: string;
  icono: string;
  detalle: string;
}

/** El reloj del juego, a la vista en toda la sección: los horarios son de ahí. */
export function HoraDelServidor({ t }: { t: (texto: string) => string }) {
  return (
    <div className="reloj">
      <Reloj ahora={queHoraEs()} />
      <p><b>{t("Ahora en el servidor")}</b> {t("Todos los horarios están en hora del servidor.")}</p>
    </div>
  );
}

/** Las raids, para pasar de una a otra dentro de la misma página. */
export function Raids({ raids, elegida, ruta, titulo }: { raids: RaidParaElegir[]; elegida: number | null; ruta: string; titulo: string }) {
  return raids.length > 0 && (
    <nav aria-label={titulo}>
      <ul className="piezas raids">
        {raids.map(({ id, raid, icono, detalle }) => (
          <li key={id}>
            <Enlace className={`pieza ${id === elegida ? "es-elegida" : ""}`} href={`${ruta}?ver=${id}`} aria-current={id === elegida ? "page" : undefined} scroll={false} transitionTypes={MISMA_PANTALLA}>
              <span className="pieza-icono"><img src={icono} alt="" width={60} height={60} /></span><b>{raid}</b><small>{detalle}</small>
            </Enlace>
          </li>
        ))}
      </ul>
    </nav>
  );
}
