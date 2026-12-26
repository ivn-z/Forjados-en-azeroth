import type { ReactNode } from "react";
import { leerAviso, reservasHechas } from "@/acciones/raid";
import { cuando, falta } from "@/lib/fechas";
import type { Idioma } from "@/lib/items";
import { lugarDado, respuestaDada } from "@/lib/textos";
import type { PaginaInicio, Personaje, RaidAbierta } from "@/lib/tipos";
import { BotonAccion } from "../accion";
import { Enlace } from "../enlace";
import { CompletarApellidos } from "../miembros/personaje";
import { Casilla, NombreDeItem } from "../muestras";
import { HacerReservas, Responder, RespuestasAMano } from "../raid/botones";
import { Visto } from "./visto";

type Traducir = (texto: string) => string;

/** Una hoja clavada en el tablón: qué falta y el botón para hacerlo. */
export function Hoja({ titulo, botones, children }: { titulo: string; botones?: ReactNode; children?: ReactNode }) {
  return (
    <li className="clavada">
      <article className="hoja">
        <h2>{titulo}</h2>
        {children}
        {botones && <div className="botones">{botones}</div>}
      </article>
    </li>
  );
}

/** Le falta decir si va, o decirlo del todo. */
export const sinDefinir = ({ respuesta }: RaidAbierta) => !respuesta || respuesta === "DUDA";

/** La raid que viene, en grande. Si falta la respuesta, se da desde acá. */
export function Cartel({ raid, personajes, social, t }: { raid: RaidAbierta; personajes: Personaje[]; social: boolean; t: Traducir }) {
  const dijo = `${t(respuestaDada(raid))}.`;
  const va = raid.respuesta === "VOY" || raid.respuesta === "TARDE";
  return (
    <li className="clavada">
      <article className="hoja cartel">
        <div className="grabado" data-escena={raid.escena} />
        <div>
          <h2>{raid.raid}</h2>
          <p><b>{t(`${cuando(raid.inicio)}${falta(raid.inicio)}`)}</b></p>
          <p>{va ? `${dijo} ${t(lugarDado(raid))}` : `${t(raid.anotados === 0 ? "Todavía no se anotó nadie." : `Van ${raid.anotados} de ${raid.lugares}.`)} ${dijo}`}</p>
          {sinDefinir(raid) && !social ? <RespuestasAMano raid={raid} personajes={personajes} /> : (
            <div className="botones">
              <Enlace className={`boton ${raid.respuesta ? "caliente" : ""}`} href={`/raid?ver=${raid.id}`}>{t("Ver la raid")}</Enlace>
              <Responder raid={raid} personajes={personajes} />
            </div>
          )}
        </div>
      </article>
    </li>
  );
}

/** Otra raid que espera su respuesta. */
export function OtraRaid({ raid, personajes, t }: { raid: RaidAbierta; personajes: Personaje[]; t: Traducir }) {
  return (
    <Hoja titulo={raid.raid} botones={<Responder raid={raid} personajes={personajes} />}>
      <p><b>{t(`${cuando(raid.inicio)}${falta(raid.inicio)}`)}</b></p>
      <p>{t(respuestaDada(raid))}.</p>
    </Hoja>
  );
}

/** El apellido es obligatorio, y estos personajes se cargaron cuando no lo era, o en la beta. */
export function SinApellido({ personajes, t }: { personajes: Personaje[]; t: Traducir }) {
  const nombres = personajes.map(({ nombre }) => nombre);
  return (
    <Hoja titulo={t(nombres.length === 1 ? `Falta el apellido de ${nombres[0]}` : `Faltan ${nombres.length} apellidos`)} botones={<CompletarApellidos personajes={personajes} />}>
      {nombres.length > 1 && <p><b>{nombres.join(", ")}</b></p>}
      <p>{t(personajes.some((uno) => uno.apellido_provisorio)
        ? "Es el segundo nombre de tu personaje en el juego. Hasta que lo pongas, queda Forever."
        : "Es el segundo nombre de tu personaje en el juego. Ahora es obligatorio.")}</p>
    </Hoja>
  );
}

export function SinReservar({ raid, t }: { raid: RaidAbierta; t: Traducir }) {
  return (
    <Hoja titulo={`${t("Tus SR de")} ${raid.raid}`} botones={
      <>
        {raid.reservas === 1 && raid.softres ? <HacerReservas link={raid.softres} clase="caliente" /> : <Enlace className="boton caliente" href={`/raid?ver=${raid.id}#softreserve`}>{t("Hacer mis SR")}</Enlace>}
        <BotonAccion accion={reservasHechas.bind(null, raid.id)}>Ya los hice</BotonAccion>
      </>
    }>
      <p>{t("Elegí los ítems que querés y poné el nombre y apellido de tu personaje: al volver se marca solo.")}</p>
    </Hoja>
  );
}

export function Aviso({ aviso, t }: { aviso: PaginaInicio["avisos"][number]; t: Traducir }) {
  return (
    <li className="clavada">
      <article className="hoja novedad">
        <div>
          <h2>{t(aviso.texto)}</h2>
          <p>{t(`${aviso.raid}, ${cuando(aviso.inicio).toLowerCase()}`)}</p>
        </div>
        <Visto accion={leerAviso.bind(null, aviso.id)} />
      </article>
    </li>
  );
}

/** Los pedidos de la guild que esperan a quien maneja el banco. */
export function PorResolver({ pedidos, idioma, t }: { pedidos: NonNullable<PaginaInicio["guild"]["pedidos"]>; idioma: Idioma; t: Traducir }) {
  return (
    <Hoja titulo={t(pedidos.cuantos === 1 ? "1 pedido por resolver" : `${pedidos.cuantos} pedidos por resolver`)} botones={<Enlace className="boton caliente" href="/banco/resolver">{t("Resolver")}</Enlace>}>
      <ul className="encargos">
        {pedidos.primeros.map((pedido) => (
          <li key={pedido.id}>
            <Casilla item={pedido} idioma={idioma} cantidad={pedido.cantidad} />
            <div><b><NombreDeItem item={pedido} idioma={idioma} /></b><p>{t(`Para ${pedido.miembro}`)}</p></div>
          </li>
        ))}
      </ul>
    </Hoja>
  );
}

export function GruposPorArmar({ grupos: { id, raid, inicio, sin_ubicar: sueltos, por_enviar: porEnviar }, t }: { grupos: NonNullable<PaginaInicio["guild"]["grupos"]>[number]; t: Traducir }) {
  return (
    <Hoja titulo={`${t("Grupos de")} ${raid}`} botones={<Enlace className="boton caliente" href={`/raid/grupos?ver=${id}`}>{t("Armar grupos")}</Enlace>}>
      <p><b>{t(cuando(inicio))}</b></p>
      <p>{t(sueltos === 0 && porEnviar ? "Está todo publicado y falta enviarlo." : sueltos === 1 ? "Queda 1 persona sin ubicar." : `Quedan ${sueltos} personas sin ubicar.`)}</p>
    </Hoja>
  );
}

export function AsistenciaPorTomar({ raid: { id, raid, inicio }, t }: { raid: NonNullable<PaginaInicio["guild"]["asistencia"]>[number]; t: Traducir }) {
  return (
    <Hoja titulo={`${t("Asistencia de")} ${raid}`} botones={<Enlace className="boton caliente" href={`/raid/asistencia?ver=${id}`}>{t("Tomar asistencia")}</Enlace>}>
      <p><b>{t(cuando(inicio))}</b></p>
      <p>{t("Cargá quiénes fueron y qué ganaron, y cerrá la raid.")}</p>
    </Hoja>
  );
}

export function QuierenEntrar({ nombres, t }: { nombres: string[]; t: Traducir }) {
  return (
    <Hoja titulo={t(nombres.length === 1 ? "1 persona quiere entrar" : `${nombres.length} personas quieren entrar`)} botones={<Enlace className="boton caliente" href="/miembros/altas">{t("Ver los pedidos")}</Enlace>}>
      <p>{nombres.slice(0, 6).join(", ")}{nombres.length > 6 && "…"}</p>
    </Hoja>
  );
}
