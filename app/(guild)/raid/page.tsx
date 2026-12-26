import { leerAviso } from "@/acciones/raid";
import { BotonAccion } from "@/componentes/accion";
import { Enlace } from "@/componentes/enlace";
import { Cara, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { AlDia } from "@/componentes/raid/al-dia";
import { NuevaRaid, Responder } from "@/componentes/raid/botones";
import { HoraDelServidor, Raids } from "@/componentes/raid/piezas";
import { Quienes } from "@/componentes/raid/quienes";
import { leFaltan, Reservas } from "@/componentes/raid/reservas";
import { Tablero } from "@/componentes/raid/tablero";
import { leer } from "@/lib/base";
import { cuando, diaConHora, falta, proximaNoche } from "@/lib/fechas";
import { idiomas, titulo, traductor } from "@/lib/idioma/servidor";
import { numero } from "@/lib/parametros";
import { sesion } from "@/lib/sesion";
import { lugarDado, respuestaDada, roles } from "@/lib/textos";
import type { PaginaRaid, RaidAbierta, Respuesta } from "@/lib/tipos";

export const generateMetadata = titulo("Raids");

const RESPUESTAS: Record<Respuesta, string> = { VOY: "vas", TARDE: "llegás tarde", DUDA: "no sabés", NO: "no vas" };

function detallar(raid: RaidAbierta): string {
  const { respuesta, clase, rol } = raid;
  if (!respuesta) {
    return "Los officers arman los grupos con quienes se anotan.";
  }
  if (respuesta === "DUDA" || respuesta === "NO") {
    return "Si cambian tus planes, avisá desde acá.";
  }
  return `${clase}, ${roles[rol!]}. ${lugarDado(raid)}`;
}

export default async function Pagina({ searchParams }: PageProps<"/raid">) {
  const ver = numero((await searchParams).ver);
  const [datos, { permisos }, t, { items: idioma }] = await Promise.all([leer<PaginaRaid>("pagina_raid", { p_evento: ver }), sesion(), traductor(), idiomas()]);
  const raid = datos.raids.find(({ id }) => id === datos.elegida);
  const principal = datos.personajes.find((uno) => uno.principal);
  const arma = permisos.includes("GRUPOS");
  return (
    <>
      <Titulo escena={raid?.escena ?? "campamento"} titulo={raid?.raid ?? t("Raid")}
        bajada={t(raid ? `${cuando(raid.inicio)}${falta(raid.inicio)}` : "No hay raids abiertas. Cuando un officer abra una, la vas a ver acá.")} reloj={<HoraDelServidor t={t} />} />
      <div className="cuerpo">
        <Raids ruta="/raid" titulo={t("Raids abiertas")} elegida={datos.elegida}
          raids={datos.raids.map((una) => ({ id: una.id, raid: una.raid, icono: una.icono, detalle: t(`${diaConHora(una.inicio)}, ${una.respuesta ? RESPUESTAS[una.respuesta] : "sin responder"}`) }))}>
          {raid && arma && <Enlace className="boton" href={`/raid/grupos?ver=${raid.id}`}>{t("Armar grupos")}</Enlace>}
          {permisos.includes("ASISTENCIA") && <Enlace className="boton" href="/raid/asistencia">{t("Asistencia y loot")}</Enlace>}
          {datos.opciones && <NuevaRaid opciones={datos.opciones} inicio={proximaNoche()} />}
        </Raids>
        {datos.avisos.length > 0 && (
          <Panel titulo={t("Avisos")}>
            <ul className="lista">
              {datos.avisos.map((aviso) => (
                <Tarjeta key={aviso.id} icono={<Cara icono="pedidos" />} botones={<BotonAccion clase="chico" accion={leerAviso.bind(null, aviso.id)}>Entendido</BotonAccion>}>
                  <h3>{t(aviso.texto)}</h3>
                  <p>{t(`${aviso.raid}, ${cuando(aviso.inicio).toLowerCase()}`)}</p>
                </Tarjeta>
              ))}
            </ul>
          </Panel>
        )}
        {raid && (
          <div className="a-la-par">
            <Panel titulo={t("Tu lugar")}>
              <div className="respuesta">
                <div className="respuesta-dada">
                  <div className="respuesta-caras" data-icono={raid.respuesta ?? "DUDA"}>
                    <Cara clase={raid.clase ?? principal?.clase} />
                    <span className="sello" />
                  </div>
                  <div>
                    <h2>{t(respuestaDada(raid))}</h2>
                    <p>{t(detallar(raid))}</p>
                    {raid.comentario && <p className="dicho">{raid.comentario}</p>}
                  </div>
                </div>
                <div className="botones"><Responder raid={raid} personajes={datos.personajes} /></div>
              </div>
            </Panel>
            <Reservas raid={raid} reservas={datos.reservas} sr={datos.sr} arma={arma} idioma={idioma} t={t} />
          </div>
        )}
        {raid && datos.tablero && (
          <Panel titulo={t("Los grupos")}>
            <Tablero evento={raid.id} datos={datos.tablero} />
          </Panel>
        )}
        {raid && <Quienes anotados={datos.anotados} cupos={datos.cupos} sr={datos.sr} arma={arma} idioma={idioma} t={t} />}
        {raid && datos.reservas.some(({ softres }) => softres) && <AlDia evento={raid.id} lectura={datos.sr.lectura} faltan={leFaltan(raid) ? 1 : 0} />}
      </div>
    </>
  );
}
