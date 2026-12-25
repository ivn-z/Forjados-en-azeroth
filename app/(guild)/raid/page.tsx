import { leerAviso } from "@/acciones/raid";
import { BotonAccion } from "@/componentes/accion";
import { Enlace } from "@/componentes/enlace";
import { Cara, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { HacerReservas, NuevaRaid, Responder } from "@/componentes/raid/botones";
import { Raids } from "@/componentes/raid/piezas";
import { Tablero } from "@/componentes/raid/tablero";
import { leer } from "@/lib/base";
import { cuando, dia, falta, proximaNoche } from "@/lib/fechas";
import { titulo, traductor } from "@/lib/idioma/servidor";
import { numero } from "@/lib/parametros";
import { sesion } from "@/lib/sesion";
import { roles } from "@/lib/textos";
import type { PaginaRaid, RaidAbierta, Respuesta, Rol } from "@/lib/tipos";

export const generateMetadata = titulo("Raids");

const RESPUESTAS: Record<Respuesta, string> = { VOY: "vas", TARDE: "llegás tarde", DUDA: "no sabés", NO: "no vas" };
const COLUMNAS: [Rol, string][] = [["TANQUE", "Tanques"], ["HEALER", "Healers"], ["DPS", "DPS"]];

function titular({ respuesta, personaje }: RaidAbierta): string {
  switch (respuesta) {
    case "VOY": return `Vas con ${personaje}`;
    case "TARDE": return `Llegás tarde con ${personaje}`;
    case "DUDA": return "No sabés si vas";
    case "NO": return "Esta vez no vas";
    default: return "Todavía no respondiste";
  }
}

function detallar({ respuesta, clase, rol, publicado, lugar }: RaidAbierta): string {
  if (!respuesta) {
    return "Los officers arman los grupos con quienes se anotan.";
  }
  if (respuesta === "DUDA" || respuesta === "NO") {
    return "Si cambian tus planes, avisá desde acá.";
  }
  const grupos = !publicado ? "Los grupos todavía no se publicaron." : lugar ? `Estás en el ${lugar}.` : "No tenés lugar en los grupos publicados.";
  return `${clase}, ${roles[rol!]}. ${grupos}`;
}

export default async function Pagina({ searchParams }: PageProps<"/raid">) {
  const ver = numero((await searchParams).ver);
  const [datos, { permisos }, t] = await Promise.all([leer<PaginaRaid>("pagina_raid", { p_evento: ver }), sesion(), traductor()]);
  const raid = datos.raids.find(({ id }) => id === datos.elegida);
  const principal = datos.personajes.find((uno) => uno.principal);
  return (
    <>
      <Titulo escena={raid?.escena ?? "campamento"} titulo={raid?.raid ?? t("Raid")}
        bajada={t(raid ? `${cuando(raid.inicio)}${falta(raid.inicio)}` : "No hay raids abiertas. Cuando un officer abra una, la vas a ver acá.")}>
        {raid && permisos.includes("GRUPOS") && <Enlace className="boton" href={`/raid/grupos?ver=${raid.id}`}>{t("Armar grupos")}</Enlace>}
        {permisos.includes("ASISTENCIA") && <Enlace className="boton" href="/raid/asistencia">{t("Asistencia y loot")}</Enlace>}
        {datos.opciones && <NuevaRaid opciones={datos.opciones} inicio={proximaNoche()} />}
      </Titulo>
      <div className="cuerpo">
        <Raids ruta="/raid" titulo={t("Raids abiertas")} elegida={datos.elegida}
          raids={datos.raids.map((una) => ({ id: una.id, raid: una.raid, icono: una.icono, detalle: t(`${dia(una.inicio)}, ${una.respuesta ? RESPUESTAS[una.respuesta] : "sin responder"}`) }))} />
        {datos.avisos.length > 0 && (
          <Panel titulo={t("Avisos")}>
            <ul className="lista">
              {datos.avisos.map((aviso) => (
                <Tarjeta key={aviso.id} icono={<Cara icono="pedidos" />} botones={<BotonAccion clase="chico" accion={leerAviso.bind(null, aviso.id)}>Entendido</BotonAccion>}>
                  <h3>{t(aviso.texto)}</h3>
                  <p>{t(`${aviso.raid}, ${dia(aviso.inicio)}`)}</p>
                </Tarjeta>
              ))}
            </ul>
          </Panel>
        )}
        {raid && (
          <Panel titulo={t("Tu lugar")}>
            <div className="respuesta">
              <div className="respuesta-dada">
                <div className="respuesta-caras" data-icono={raid.respuesta ?? "DUDA"}>
                  <Cara clase={raid.clase ?? principal?.clase} />
                  <span className="sello" />
                </div>
                <div>
                  <h2>{t(titular(raid))}</h2>
                  <p>{t(detallar(raid))}</p>
                  {raid.comentario && <p className="dicho">{raid.comentario}</p>}
                </div>
              </div>
              <div className="botones">
                <Responder raid={raid} personajes={datos.personajes} />
                {raid.reservas === 1 && raid.softres && <HacerReservas link={raid.softres} clase="" />}
                {raid.reservas > 1 && <Enlace className="boton" href="/softreserve">{t("Hacer mis SR")}</Enlace>}
              </div>
            </div>
          </Panel>
        )}
        {raid && datos.tablero && (
          <Panel titulo={t("Los grupos")}>
            <Tablero evento={raid.id} datos={datos.tablero} />
          </Panel>
        )}
        {raid && (
          <Panel titulo={t("Quiénes van")}>
            <div className="cuadro">
              {COLUMNAS.map(([rol, nombre]) => {
                const suyos = datos.anotados.filter((uno) => uno.rol === rol);
                const cupo = datos.cupos[rol];
                return (
                  <section key={rol}>
                    <header className="rotulo" data-icono={rol}><h3>{t(nombre)}</h3><span>{cupo === null ? suyos.length : t(`${suyos.length} de ${cupo}`)}</span></header>
                    <ul>
                      {suyos.map(({ id, nombre: personaje, clase, tarde }) => (
                        <li key={id} className="ficha" data-clase={clase}><span><b>{personaje}</b></span>{tarde && <small>{t("Llega tarde")}</small>}</li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
