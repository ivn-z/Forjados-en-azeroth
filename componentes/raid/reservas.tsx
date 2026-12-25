import { reservasHechas } from "@/acciones/raid";
import type { Idioma } from "@/lib/items";
import type { PaginaRaid, RaidAbierta } from "@/lib/tipos";
import { BotonAccion } from "../accion";
import { Cara, Casilla, NombreDeItem, Panel, Tarjeta } from "../muestras";
import { CopiarLink, HacerReservas, PonerLink } from "./botones";

interface Datos {
  raid: RaidAbierta;
  reservas: PaginaRaid["reservas"];
  sr: PaginaRaid["sr"];
  arma: boolean;
  idioma: Idioma;
  t: (texto: string) => string;
}

/** En qué está quien mira con sus SR, qué puede hacer y con qué sello va. */
function situacion({ raid, reservas, sr, arma }: Datos): [titulo: string, texto: string, sello?: "HECHO" | "DUDA"] {
  const listas = reservas.filter(({ softres }) => softres);
  if (listas.length === 0) {
    return ["Todavía no hay lista", arma ? "Poné el link y la guild reserva desde acá." : "Cuando un officer ponga el link, la vas a ver acá."];
  }
  if (sr.mios) {
    return ["Ya hiciste tus SR", sr.mios.length === 0 ? "Estás en la lista. Para ver o cambiar tus ítems, abrila." : "", "HECHO"];
  }
  if (listas.every((lista) => lista.no_existe)) {
    return ["Esa lista no existe", arma ? "softres.it no la encuentra. Revisá el link." : "softres.it no la encuentra. Avisale a un officer."];
  }
  if (raid.reservo && sr.leidas) {
    return ["Avisaste que ya los hiciste", `En la lista no está ${raid.personaje}. Fijate con qué nombre reservaste.`, "DUDA"];
  }
  if (raid.reservo) {
    return ["Ya hiciste tus SR", "Para verlos o cambiarlos, abrí la lista.", "HECHO"];
  }
  return leFaltan(raid)
    ? ["Te faltan tus SR", "Elegí los ítems que querés y poné el nombre y apellido de tu personaje: al volver se marca solo.", "DUDA"]
    : ["La lista está abierta", "Reservá los ítems que querés: si caen, los tiran solo quienes los reservaron."];
}

/** Va a la raid, ya hay lista y no reservó. */
export const leFaltan = ({ respuesta, reservas, reservo }: RaidAbierta) => (respuesta === "VOY" || respuesta === "TARDE") && reservas > 0 && !reservo;

/** El SoftReserve de la raid que se mira. La lista es una sola, salvo que la guild vaya en varios cores. */
export function Reservas(datos: Datos) {
  const { raid, reservas, sr, arma, idioma, t } = datos;
  const unica = reservas.length === 1 ? reservas[0] : null;
  const falta = leFaltan(raid);
  const hechas = raid.reservo || sr.mios !== null; // puede haber reservado sin anotarse a la raid
  const [titulo, texto, sello] = situacion(datos);
  const yaLosHice = falta && <BotonAccion accion={reservasHechas.bind(null, raid.id)}>Ya los hice</BotonAccion>;
  return (
    <Panel id="softreserve" titulo="SoftReserve" botones={arma && unica && <PonerLink evento={raid.id} reserva={unica} inicio={raid.inicio} />}>
      <div className="respuesta">
        <div className="respuesta-dada">
          <div className="respuesta-caras" data-icono={sello}>
            <Cara icono="reservas" />
            {sello && <span className="sello" />}
          </div>
          <div>
            <h2>{t(titulo)}</h2>
            {texto && <p>{t(texto)}</p>}
            {sr.mios && sr.mios.length > 0 && (
              <ul className="mis-sr">
                {sr.mios.map((item) => (
                  <li key={item.id_juego}>
                    <Casilla item={item} idioma={idioma} cantidad={item.cantidad > 1 ? item.cantidad : undefined} />
                    <NombreDeItem item={item} idioma={idioma} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {unica?.softres && (
          <div className="botones">
            <HacerReservas link={unica.softres} hechas={hechas || unica.no_existe} clase={falta ? "caliente" : ""} />
            {yaLosHice}
            {!unica.no_existe && <CopiarLink link={unica.softres} />}
          </div>
        )}
      </div>
      {!unica && (
        <ul className="lista ancha">
          {reservas.map((reserva) => (
            <Tarjeta key={reserva.id} botones={(reserva.softres || arma) && (
              <>
                {reserva.softres && <HacerReservas link={reserva.softres} hechas={hechas || reserva.no_existe} clase={`chico ${falta && !reserva.no_existe ? "caliente" : ""}`} />}
                {reserva.softres && !reserva.no_existe && <CopiarLink link={reserva.softres} clase="chico" />}
                {arma && <PonerLink evento={raid.id} reserva={reserva} inicio={raid.inicio} />}
              </>
            )}>
              <h3>{reserva.nombre}</h3>
              {(!reserva.softres || reserva.no_existe) && <p>{t(reserva.softres ? "softres.it no encuentra esta lista." : "Todavía no hay lista.")}</p>}
            </Tarjeta>
          ))}
        </ul>
      )}
      {!unica && yaLosHice && <div className="botones">{yaLosHice}</div>}
    </Panel>
  );
}
