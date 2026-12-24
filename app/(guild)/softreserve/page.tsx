import type { Metadata } from "next";
import { Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { CopiarLink, HacerReservas, PonerLink } from "@/componentes/raid/botones";
import { leer } from "@/lib/base";
import { cuando } from "@/lib/fechas";
import { traductor } from "@/lib/idioma/servidor";
import { sesion } from "@/lib/sesion";
import type { Reserva } from "@/lib/tipos";

export const metadata: Metadata = { title: "SoftReserve" };

export default async function Pagina() {
  const [reservas, { permisos }, t] = await Promise.all([leer<Reserva[]>("pagina_reservas"), sesion(), traductor()]);
  const arma = permisos.includes("GRUPOS");
  return (
    <>
      <Titulo escena="fragua" titulo="SoftReserve" bajada={t("Reservá los ítems que querés antes de cada raid: si caen, los tiran solo quienes los reservaron. Las listas son de softres.it.")} />
      <div className="cuerpo">
        <Panel titulo={t("Raids abiertas")}>
          {reservas.length === 0 ? <p className="vacio">{t("No hay raids abiertas. Cuando un officer abra una, la vas a ver acá.")}</p> : (
            <ul className="lista ancha">
              {reservas.map((reserva) => (
                <Tarjeta key={reserva.id} icono={<span className="casilla"><img src={reserva.icono} alt="" width={60} height={60} /></span>} botones={(reserva.softres || arma) && (
                  <>
                    {reserva.softres && <HacerReservas link={reserva.softres} clase="chico caliente" />}
                    {reserva.softres && <CopiarLink link={reserva.softres} />}
                    {arma && <PonerLink reserva={reserva} />}
                  </>
                )}>
                  <h3>{reserva.nombre}</h3>
                  <p>{t(cuando(reserva.inicio))}</p>
                  {!reserva.softres && <p>{t("Todavía no hay lista.")}</p>}
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
