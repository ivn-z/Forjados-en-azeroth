import type { Metadata } from "next";
import { ElegirMiembro } from "@/componentes/miembros/elegir";
import { Casilla, NombreDeItem, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { leer } from "@/lib/base";
import { diaCompleto, fecha } from "@/lib/fechas";
import { idiomas, traductor } from "@/lib/idioma/servidor";
import { numero } from "@/lib/parametros";
import { jefes } from "@/lib/textos";
import type { EstadoAsistencia, PaginaHistorial } from "@/lib/tipos";

export const metadata: Metadata = { title: "Historial" };

const COMO_FUE: Record<EstadoAsistencia, string> = { PRESENTE: "Fue con", TARDE: "Llegó tarde con", BANCA: "Quedó en banca con", AUSENTE: "Faltó" };

export default async function Pagina({ searchParams }: PageProps<"/historial">) {
  const de = numero((await searchParams).de);
  const [{ miembro, miembros, asistencia, loot, raids }, t, { items: idioma }] = await Promise.all([leer<PaginaHistorial>("pagina_historial", { p_miembro: de }), traductor(), idiomas()]);
  return (
    <>
      <Titulo escena="cumbre" titulo={t("Historial")}
        bajada={t(asistencia ? `${asistencia.asistidas} de ${asistencia.raids} ${asistencia.raids === 1 ? "raid" : "raids"}: ${asistencia.porcentaje}% de asistencia` : "Raids, logs y loot de cada uno.")} />
      <div className="cuerpo">
        <ElegirMiembro miembros={miembros} elegido={miembro} />
        <Panel titulo={t("Loot ganado")}>
          {loot.length === 0 ? <p className="vacio">{t("Todavía no ganó loot.")}</p> : (
            <ul className="tarjetas">
              {loot.map((uno) => (
                <Tarjeta key={uno.id} icono={<Casilla item={uno} idioma={idioma} />}>
                  <h3><NombreDeItem item={uno} idioma={idioma} /></h3>
                  <p data-clase={uno.clase}><b className="nombre">{uno.nombre}</b></p>
                  <p>{[uno.raid, uno.jefe, fecha(uno.inicio)].filter(Boolean).join(", ")}</p>
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
        <Panel titulo={t("Raids")}>
          {raids.length === 0 ? <p className="vacio">{t("Todavía no hay raids cerradas.")}</p> : (
            <ul className="lista">
              {raids.map((raid, indice) => (
                <Tarjeta key={`${raid.id}-${indice}`} icono={<span className="casilla"><img src={raid.icono} alt="" width={60} height={60} loading="lazy" /></span>}
                  botones={raid.log && <a className="boton chico" href={raid.log} target="_blank" rel="noopener">{t("Ver el log")}</a>}>
                  <h3>{raid.raid}</h3>
                  <p>{t(diaCompleto(raid.inicio))}</p>
                  <p data-clase={raid.clase ?? undefined}>{t(COMO_FUE[raid.estado])}{raid.estado !== "AUSENTE" && <> <b className="nombre">{raid.nombre}</b></>}</p>
                  {raid.jefes_muertos !== null && <p>{t(jefes(raid.jefes_muertos, raid.jefes))}</p>}
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
