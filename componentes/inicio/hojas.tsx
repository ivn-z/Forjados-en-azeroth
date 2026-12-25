import type { ReactNode } from "react";
import { leerAviso, reservasHechas } from "@/acciones/raid";
import { cuando, dia, falta } from "@/lib/fechas";
import { nombreEn, type Idioma } from "@/lib/items";
import { lugarDado, respuestaDada } from "@/lib/textos";
import type { PaginaInicio, Personaje, RaidPropia } from "@/lib/tipos";
import { BotonAccion } from "../accion";
import { Enlace } from "../enlace";
import { HacerReservas, Responder, RespuestasAMano } from "../raid/botones";

type Traducir = (texto: string) => string;

/** Una hoja clavada en el tablón: qué falta y el botón para hacerlo. */
export function Hoja({ titulo, botones, children }: { titulo: string; botones?: ReactNode; children?: ReactNode }) {
  return (
    <li className="clavada">
      <article className="hoja">
        <h3>{titulo}</h3>
        {children}
        {botones && <div className="botones">{botones}</div>}
      </article>
    </li>
  );
}

/** Le falta decir si va, o decirlo del todo. */
export const sinDefinir = ({ respuesta }: RaidPropia) => !respuesta || respuesta === "DUDA";

/** La raid que viene, en grande. Si falta la respuesta, se da desde acá. */
export function Cartel({ raid, personajes, social, t }: { raid: RaidPropia; personajes: Personaje[]; social: boolean; t: Traducir }) {
  const dijo = `${t(respuestaDada(raid))}.`;
  const va = raid.respuesta === "VOY" || raid.respuesta === "TARDE";
  return (
    <div className="clavada">
      <article className="hoja cartel">
        <div className="grabado" data-escena={raid.escena} />
        <div>
          <h3>{raid.raid}</h3>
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
    </div>
  );
}

/** Otra raid que espera su respuesta. */
export function OtraRaid({ raid, personajes, t }: { raid: RaidPropia; personajes: Personaje[]; t: Traducir }) {
  return (
    <Hoja titulo={raid.raid} botones={<Responder raid={raid} personajes={personajes} />}>
      <p><b>{t(`${cuando(raid.inicio)}${falta(raid.inicio)}`)}</b></p>
      <p>{t(respuestaDada(raid))}.</p>
    </Hoja>
  );
}

export function SinReservar({ raid, t }: { raid: RaidPropia; t: Traducir }) {
  return (
    <Hoja titulo={`${t("Tus SR de")} ${raid.raid}`} botones={
      <>
        {raid.reservas === 1 && raid.softres ? <HacerReservas link={raid.softres} clase="caliente" /> : <Enlace className="boton caliente" href="/softreserve">{t("Hacer mis SR")}</Enlace>}
        <BotonAccion accion={reservasHechas.bind(null, raid.id)}>Ya los hice</BotonAccion>
      </>
    }>
      <p>{t("Reservá los ítems que querés antes de la raid.")}</p>
    </Hoja>
  );
}

export function Aviso({ aviso, t }: { aviso: PaginaInicio["avisos"][number]; t: Traducir }) {
  return (
    <Hoja titulo={t(aviso.texto)} botones={<BotonAccion accion={leerAviso.bind(null, aviso.id)}>Entendido</BotonAccion>}>
      <p>{t(`${aviso.raid}, ${dia(aviso.inicio)}`)}</p>
    </Hoja>
  );
}

/** Lo que la guild espera de quien tiene permisos. Lo que no puede hacer, la base no lo manda. */
export function DeLaGuild({ guild, idioma, t }: { guild: PaginaInicio["guild"]; idioma: Idioma; t: Traducir }) {
  const { pedidos, grupos = [], asistencia = [], ingresos = [] } = guild;
  return (
    <>
      {pedidos && pedidos.cuantos > 0 && (
        <Hoja titulo={t(pedidos.cuantos === 1 ? "1 pedido al banco" : `${pedidos.cuantos} pedidos al banco`)} botones={<Enlace className="boton caliente" href="/banco/resolver">{t("Resolver")}</Enlace>}>
          <ul className="encargos">
            {pedidos.primeros.map((pedido) => (
              <li key={pedido.id} data-calidad={pedido.calidad}>
                {pedido.icono && <img src={pedido.icono} alt="" width={42} height={42} />}
                <span><b>{t(`${pedido.miembro} pide ${pedido.cantidad}`)}</b> <span className="item">{nombreEn(idioma, pedido.item, pedido.item_en)}</span></span>
              </li>
            ))}
          </ul>
        </Hoja>
      )}
      {grupos.map(({ id, raid, inicio, sin_ubicar: sueltos, por_enviar: porEnviar }) => (
        <Hoja key={`grupos-${id}`} titulo={`${t("Grupos de")} ${raid}`} botones={<Enlace className="boton caliente" href={`/raid/grupos?ver=${id}`}>{t("Armar grupos")}</Enlace>}>
          <p><b>{t(cuando(inicio))}</b></p>
          <p>{t(sueltos === 0 && porEnviar ? "Está todo publicado y falta enviarlo." : sueltos === 1 ? "Queda 1 persona sin ubicar." : `Quedan ${sueltos} personas sin ubicar.`)}</p>
        </Hoja>
      ))}
      {asistencia.map(({ id, raid, inicio }) => (
        <Hoja key={`asistencia-${id}`} titulo={`${t("Asistencia de")} ${raid}`} botones={<Enlace className="boton caliente" href={`/raid/asistencia?ver=${id}`}>{t("Tomar asistencia")}</Enlace>}>
          <p><b>{t(cuando(inicio))}</b></p>
          <p>{t("Cargá quiénes fueron y qué ganaron, y cerrá la raid.")}</p>
        </Hoja>
      ))}
      {ingresos.length > 0 && (
        <Hoja titulo={t(ingresos.length === 1 ? "1 persona quiere entrar" : `${ingresos.length} personas quieren entrar`)} botones={<Enlace className="boton caliente" href="/miembros/altas">{t("Ver los pedidos")}</Enlace>}>
          <p>{ingresos.slice(0, 6).join(", ")}{ingresos.length > 6 && "…"}</p>
        </Hoja>
      )}
    </>
  );
}

export const hayAlgo = ({ pedidos, grupos, asistencia, ingresos }: PaginaInicio["guild"]) =>
  Boolean(pedidos?.cuantos || grupos?.length || asistencia?.length || ingresos?.length);
