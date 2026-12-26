import { anularLoot, cerrarRaid, completarAsistencia } from "@/acciones/raid";
import { BotonAccion } from "@/componentes/accion";
import { Enlace } from "@/componentes/enlace";
import { Cara, Casilla, NombreDeItem, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { CargarLoot, CargarResultado, Estados, PegarNombres } from "@/componentes/raid/asistencia";
import { HoraDelServidor, Raids } from "@/componentes/raid/piezas";
import { leer } from "@/lib/base";
import { cuando, diaConHora } from "@/lib/fechas";
import { idiomas, titulo, traductor } from "@/lib/idioma/servidor";
import { numero } from "@/lib/parametros";
import { exigir } from "@/lib/sesion";
import { jefes } from "@/lib/textos";
import type { PaginaAsistencia } from "@/lib/tipos";

export const generateMetadata = titulo("Asistencia y loot");

export default async function Pagina({ searchParams }: PageProps<"/raid/asistencia">) {
  const ver = numero((await searchParams).ver);
  await exigir("ASISTENCIA");
  const [datos, t, { items: idioma }] = await Promise.all([leer<PaginaAsistencia>("pagina_asistencia", { p_evento: ver }), traductor(), idiomas()]);
  const raid = datos.raids.find(({ id }) => id === datos.elegida);
  return (
    <>
      <Titulo escena={raid?.escena ?? "campamento"} titulo={t("Asistencia y loot")}
        bajada={t(raid ? `${raid.raid}, ${cuando(raid.inicio).toLowerCase()}. ${raid.cerrada ? "Está cerrada: lo que cambies se ve en el historial" : "Sigue abierta"}` : "Todavía no hay raids.")} reloj={<HoraDelServidor t={t} />} />
      <div className="cuerpo">
        <Raids ruta="/raid/asistencia" titulo={t("Raids")} elegida={datos.elegida}
          raids={datos.raids.map((una) => ({ id: una.id, raid: una.raid, icono: una.icono, detalle: `${t(diaConHora(una.inicio))}, ${t(una.cerrada ? "cerrada" : "abierta")}` }))}>
          <Enlace className="boton" href="/raid">{t("Volver a las raids")}</Enlace>
          {raid && !raid.cerrada && (
            <BotonAccion clase="caliente" accion={cerrarRaid.bind(null, raid.id)}
              pregunta={["¿Cerrar la raid? Pasa al historial de todos y ya no se pueden cambiar los grupos. La asistencia y el loot los podés corregir después.", "Cerrar la raid"]}>Cerrar la raid</BotonAccion>
          )}
        </Raids>
        {raid && (
          <>
            <Panel titulo={t("Asistencia")} botones={<><PegarNombres evento={raid.id} /><BotonAccion accion={completarAsistencia.bind(null, raid.id)}>Completar los que faltan</BotonAccion></>}>
              <ul className="lista">
                {datos.planilla.map(({ id, nombre, clase, grupo, se_anoto: seAnoto, estado }) => (
                  <Tarjeta key={id} icono={<Cara clase={clase} />} extra={<Estados evento={raid.id} personaje={id} estado={estado} />}>
                    <h3 className="nombre" data-clase={clase}>{nombre}</h3>
                    <p>{t(grupo ? `Grupo ${grupo}` : seAnoto ? "Se anotó, sin grupo" : "No se anotó")}</p>
                  </Tarjeta>
                ))}
              </ul>
            </Panel>
            <Panel titulo={t("Loot")} botones={<CargarLoot evento={raid.id} planilla={datos.planilla} />}>
              {datos.loot.length === 0 ? <p className="vacio">{t("Todavía no cargaste loot de esta raid.")}</p> : (
                <ul className="tarjetas">
                  {datos.loot.map((loot) => (
                    <Tarjeta key={loot.id} icono={<Casilla item={loot} idioma={idioma} />} botones={
                      <BotonAccion clase="chico" accion={anularLoot.bind(null, loot.id)} pregunta={["¿Quitar este loot? Deja de aparecer en el historial.", "Quitar"]}>Quitar</BotonAccion>}>
                      <h3><NombreDeItem item={loot} idioma={idioma} /></h3>
                      <p data-clase={loot.clase}><b className="nombre">{loot.nombre}</b></p>
                      {loot.jefe && <p>{loot.jefe}</p>}
                    </Tarjeta>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel titulo={t("Jefes y log")}>
              <ul className="lista">
                {datos.resultados.map((resultado) => (
                  <Tarjeta key={resultado.core} icono={<Cara icono="movimientos" />} botones={<CargarResultado evento={raid.id} resultado={resultado} />}>
                    <h3>{t(resultado.nombre)}</h3>
                    <p>{t(jefes(resultado.jefes_muertos, resultado.jefes))}</p>
                    {resultado.log && <p><a href={resultado.log} target="_blank" rel="noopener">{t("Ver el log")}</a></p>}
                  </Tarjeta>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </div>
    </>
  );
}
