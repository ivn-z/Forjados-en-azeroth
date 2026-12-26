import { anotarA, cancelarRaid, descartarCambios, deshacerVaciado, publicarGrupos, vaciarGrupos } from "@/acciones/raid";
import { BotonAccion } from "@/componentes/accion";
import { Enlace } from "@/componentes/enlace";
import { Cara, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { EnviarGrupos, SumarExterno } from "@/componentes/raid/botones";
import { HoraDelServidor, Raids } from "@/componentes/raid/piezas";
import { Tablero } from "@/componentes/raid/tablero";
import { leer } from "@/lib/base";
import { cuando, diaConHora } from "@/lib/fechas";
import { titulo, traductor } from "@/lib/idioma/servidor";
import { numero } from "@/lib/parametros";
import { exigir } from "@/lib/sesion";
import type { PaginaGrupos, RaidAbierta } from "@/lib/tipos";

export const generateMetadata = titulo("Armar grupos");

const FALTAN = { DUDA: "No sabe", NO: "No viene", SIN: "No respondió" };

function envio({ publicado, enviado, por_enviar: falta }: RaidAbierta): string {
  if (!publicado) {
    return "Los grupos todavía no se publicaron";
  }
  return !falta ? "Los grupos ya se enviaron" : enviado ? "Publicaste cambios y falta enviarlos" : "Los grupos están publicados, falta enviarlos";
}

function cambio(antes: string | null, ahora: string | null): string {
  return antes === null ? `entra al ${ahora}` : ahora === null ? `sale del ${antes}` : `pasa del ${antes} al ${ahora}`;
}

export default async function Pagina({ searchParams }: PageProps<"/raid/grupos">) {
  const ver = numero((await searchParams).ver);
  const { beta } = await exigir("GRUPOS");
  const [datos, t] = await Promise.all([leer<PaginaGrupos>("pagina_grupos", { p_evento: ver }), traductor()]);
  const raid = datos.raids.find(({ id }) => id === datos.elegida);
  return (
    <>
      <Titulo escena={raid?.escena ?? "campamento"} titulo={t("Armar grupos")}
        bajada={t(raid ? `${cuando(raid.inicio)}. ${envio(raid)}` : "No hay raids abiertas. Cuando un officer abra una, la vas a ver acá.")} reloj={<HoraDelServidor t={t} />} />
      <div className="cuerpo">
        <Raids ruta="/raid/grupos" titulo={t("Raids abiertas")} elegida={datos.elegida}
          raids={datos.raids.map((una) => ({ id: una.id, raid: una.raid, icono: una.icono, detalle: `${t(diaConHora(una.inicio))}, ${t(`${una.anotados} de ${una.lugares}`)}` }))}>
          <Enlace className="boton" href={raid ? `/raid?ver=${raid.id}` : "/raid"}>{t("Ver la raid")}</Enlace>
          {raid?.publicado && <EnviarGrupos evento={raid.id} discord={datos.discord} />}
          {raid && <BotonAccion clase="caliente" accion={publicarGrupos.bind(null, raid.id)}>Publicar</BotonAccion>}
        </Raids>
        {raid && datos.tablero && (
          <>
            <Panel titulo={t("Los grupos")} botones={
              <>
                <SumarExterno evento={raid.id} beta={beta} />
                {raid.se_vacio && <BotonAccion accion={deshacerVaciado.bind(null, raid.id)}>Deshacer el vaciado</BotonAccion>}
                <BotonAccion accion={vaciarGrupos.bind(null, raid.id)} pregunta={["¿Sacar a todos de los grupos? Se puede deshacer.", "Vaciar"]}>Vaciar</BotonAccion>
              </>
            }>
              <Tablero key={raid.id} evento={raid.id} datos={datos.tablero} armar />
            </Panel>
            {datos.cambios && (
              <Panel titulo={t("Cambios sin publicar")} botones={datos.cambios.length > 0 &&
                <BotonAccion accion={descartarCambios.bind(null, raid.id)} pregunta={["¿Volver a los grupos publicados? Se pierden los cambios que hiciste después.", "Volver a lo publicado"]}>Volver a lo publicado</BotonAccion>}>
                {datos.cambios.length === 0 ? <p className="vacio">{t("Lo que ves arriba es lo mismo que ve la guild.")}</p> : (
                  <ul className="tarjetas">
                    {datos.cambios.map(({ id, nombre, antes, ahora }) => <Tarjeta key={id}><b>{nombre}</b> <span>{t(cambio(antes, ahora))}</span></Tarjeta>)}
                  </ul>
                )}
              </Panel>
            )}
            <Panel titulo={t("No confirmaron")}>
              {datos.faltan.length === 0 ? <p className="vacio">{t("Respondieron todos.")}</p> : (
                <ul className="tarjetas">
                  {datos.faltan.map(({ id, nombre, clase, respuesta, comentario }) => (
                    <Tarjeta key={id} icono={<Cara clase={clase} />} botones={<BotonAccion clase="chico" accion={anotarA.bind(null, raid.id, id)}>Anotar</BotonAccion>}>
                      <h3 className="nombre" data-clase={clase}>{nombre}</h3>
                      <p>{t(FALTAN[respuesta])}</p>
                      {comentario && <p>{comentario}</p>}
                    </Tarjeta>
                  ))}
                </ul>
              )}
            </Panel>
            <div className="al-pie">
              <BotonAccion clase="peligro" accion={cancelarRaid.bind(null, raid.id)}
                pregunta={["¿Cancelar esta raid? Les llega un aviso a todos los anotados y no se puede deshacer.", "Cancelar esta raid"]}>Cancelar esta raid</BotonAccion>
            </div>
          </>
        )}
      </div>
    </>
  );
}
