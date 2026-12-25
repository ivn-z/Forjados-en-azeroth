import { cookies } from "next/headers";
import { Enlace } from "@/componentes/enlace";
import { Aviso, Cartel, DeLaGuild, hayAlgo, Hoja, OtraRaid, sinDefinir, SinReservar } from "@/componentes/inicio/hojas";
import { contar, contarGuias, Recientes } from "@/componentes/inicio/recientes";
import { Panel } from "@/componentes/muestras";
import { leer } from "@/lib/base";
import { queDiaEs } from "@/lib/fechas";
import { GUIAS, leerGuias } from "@/lib/galletas";
import { idiomas, titulo, traductor } from "@/lib/idioma/servidor";
import { sesion } from "@/lib/sesion";
import type { PaginaInicio } from "@/lib/tipos";
import "@/estilos/inicio.css";

export const generateMetadata = titulo("Inicio");

/** Es un resumen: cuántas hojas de cada cosa, cuántas entran al lado de la raid y cuántos renglones de lo último. */
const HOJAS = 3;
const AL_LADO = 3;
const RENGLONES = 6;

const resumen = (cuantas: number) => (cuantas === 0 ? "No te queda nada pendiente." : cuantas === 1 ? "Te queda 1 cosa pendiente." : `Te quedan ${cuantas} cosas pendientes.`);

export default async function Pagina() {
  const vistas = leerGuias((await cookies()).get(GUIAS)?.value);
  const [datos, { previa, clase }, t, { items: idioma }] = await Promise.all([
    leer<PaginaInicio>("pagina_inicio", { p_guias: vistas.map(({ id }) => id) }), sesion(), traductor(), idiomas()]);
  const { raids, social, avisos, personajes, guild } = datos;

  // La próxima que le importa: si ya avisó que no va, la que sigue.
  const proxima = raids.find(({ respuesta }) => respuesta !== "NO") ?? raids[0];
  const sinResponder = social ? [] : raids.filter(sinDefinir);
  const sinReservar = raids.filter(({ respuesta, reservas, reservo }) => (respuesta === "VOY" || respuesta === "TARDE") && reservas > 0 && !reservo);
  const pendientes = avisos.length + sinResponder.length + sinReservar.length;

  const notas = [
    ...avisos.slice(0, HOJAS).map((aviso) => <Aviso key={`aviso-${aviso.id}`} aviso={aviso} t={t} />),
    ...sinResponder.filter((raid) => raid !== proxima).slice(0, HOJAS).map((raid) => <OtraRaid key={`raid-${raid.id}`} raid={raid} personajes={personajes} t={t} />),
    ...sinReservar.slice(0, HOJAS).map((raid) => <SinReservar key={`sr-${raid.id}`} raid={raid} t={t} />),
  ];

  // Lo que respondió para la raid del cartel ya está en el cartel. Las guías son de este dispositivo: en la vista previa, de otra persona.
  const hechos = [
    ...datos.recientes.filter((hecho) => !(hecho.tipo === "RESPUESTA" && hecho.id === proxima?.id)).map((hecho) => contar(hecho, t, idioma)),
    ...(previa ? [] : contarGuias(vistas, datos.guias, t)),
  ].sort((uno, otro) => Date.parse(otro.cuando) - Date.parse(uno.cuando)).slice(0, RENGLONES);

  const mios = [
    { lleva: "/banco/pedidos", icono: "pedidos", texto: "Pedidos", detalle: datos.pedidos === 0 ? "al día" : `${datos.pedidos} en espera` },
    { lleva: "/historial", icono: "historial", texto: "Historial", detalle: datos.asistencia === null ? "sin raids aún" : `fuiste al ${datos.asistencia}%` },
    { lleva: "/cuenta", clase, texto: "Personajes", detalle: personajes.length === 1 ? "tu main" : personajes.length === 2 ? "tu main y 1 alt" : `tu main y ${personajes.length - 1} alts` },
    { lleva: "/guias", icono: "guias", texto: "Guías", detalle: "jefe por jefe" },
  ];

  return (
    <div className="cuerpo inicio es-campamento">
      <section className="tablon" aria-labelledby="tablon">
        <header className="letrero">
          <h1 id="tablon">{t("Tu tablón")}</h1>
          <p>{t(queDiaEs())}. {t(resumen(pendientes))}</p>
        </header>
        <div className="tablas">
          <h2 className="solo-lector">{t("Lo que viene")}</h2>
          <div className={`frente ${notas.length === 0 ? "sola" : ""}`}>
            {proxima ? <Cartel raid={proxima} personajes={personajes} social={social} t={t} /> : (
              <ul><Hoja titulo={t("No hay raids abiertas")}><p>{t("Cuando un officer abra una, la vas a ver acá.")}</p></Hoja></ul>
            )}
            {notas.length > 0 && <ul>{notas.slice(0, AL_LADO)}</ul>}
          </div>
          {notas.length > AL_LADO && <ul className="de-a-dos">{notas.slice(AL_LADO)}</ul>}
          {hayAlgo(guild) && (
            <>
              <h2 className="corte">{t("Para la guild")}</h2>
              <ul className="de-a-dos"><DeLaGuild guild={guild} idioma={idioma} t={t} /></ul>
            </>
          )}
        </div>
      </section>
      <div className="al-lado">
        <Panel titulo={t("Lo último que hiciste")}><Recientes hechos={hechos} t={t} /></Panel>
        <Panel titulo={t("Lo tuyo")}>
          <ul className="mios">
            {mios.map(({ lleva, icono, clase: suya, texto, detalle }) => (
              <li key={lleva}>
                <Enlace className="pieza" href={lleva}>
                  <span className="pieza-icono" data-icono={icono} data-clase={suya ?? undefined} /><b>{t(texto)}</b><small>{t(detalle)}</small>
                </Enlace>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
