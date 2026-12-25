import { reservasHechas } from "@/acciones/raid";
import type { RaidAbierta, Reserva } from "@/lib/tipos";
import { BotonAccion } from "../accion";
import { Cara, Panel, Tarjeta } from "../muestras";
import { CopiarLink, HacerReservas, PonerLink } from "./botones";

type Traducir = (texto: string) => string;

/** En qué está quien mira con sus SR, y qué puede hacer. */
function situacion(hayLista: boolean, falta: boolean, { reservo }: RaidAbierta, arma: boolean): [string, string] {
  if (!hayLista) {
    return ["Todavía no hay lista", arma ? "Poné el link y la guild reserva desde acá." : "Cuando un officer ponga el link, la vas a ver acá."];
  }
  if (reservo) {
    return ["Ya hiciste tus SR", "Para verlos o cambiarlos, abrí la lista."];
  }
  return [falta ? "Te faltan tus SR" : "La lista está abierta", "Reservá los ítems que querés: si caen, los tiran solo quienes los reservaron."];
}

/** El SoftReserve de la raid que se mira. La lista es una sola, salvo que la guild vaya en varios cores. */
export function Reservas({ raid, reservas, arma, t }: { raid: RaidAbierta; reservas: Reserva[]; arma: boolean; t: Traducir }) {
  const unica = reservas.length === 1 ? reservas[0] : null;
  const hayLista = reservas.some(({ softres }) => softres);
  const falta = hayLista && (raid.respuesta === "VOY" || raid.respuesta === "TARDE") && !raid.reservo;
  const estado = hayLista && raid.reservo ? "HECHO" : falta ? "DUDA" : undefined;
  const [titulo, texto] = situacion(hayLista, falta, raid, arma);
  const yaLosHice = falta && <BotonAccion accion={reservasHechas.bind(null, raid.id)}>Ya los hice</BotonAccion>;
  return (
    <Panel id="softreserve" titulo="SoftReserve" botones={arma && unica && <PonerLink reserva={unica} inicio={raid.inicio} />}>
      <div className="respuesta">
        <div className="respuesta-dada">
          <div className="respuesta-caras" data-icono={estado}>
            <Cara icono="reservas" />
            {estado && <span className="sello" />}
          </div>
          <div>
            <h2>{t(titulo)}</h2>
            <p>{t(texto)}</p>
          </div>
        </div>
        {unica?.softres && (
          <div className="botones">
            <HacerReservas link={unica.softres} hechas={raid.reservo} clase={falta ? "caliente" : ""} />
            {yaLosHice}
            <CopiarLink link={unica.softres} />
          </div>
        )}
      </div>
      {!unica && (
        <ul className="lista ancha">
          {reservas.map((reserva) => (
            <Tarjeta key={reserva.id} botones={(reserva.softres || arma) && (
              <>
                {reserva.softres && <HacerReservas link={reserva.softres} hechas={raid.reservo} clase={`chico ${falta ? "caliente" : ""}`} />}
                {reserva.softres && <CopiarLink link={reserva.softres} clase="chico" />}
                {arma && <PonerLink reserva={reserva} inicio={raid.inicio} />}
              </>
            )}>
              <h3>{reserva.nombre}</h3>
              {!reserva.softres && <p>{t("Todavía no hay lista.")}</p>}
            </Tarjeta>
          ))}
        </ul>
      )}
      {!unica && yaLosHice && <div className="botones">{yaLosHice}</div>}
    </Panel>
  );
}
