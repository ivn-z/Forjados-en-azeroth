import { elegirPrincipal, quitarPersonaje } from "@/acciones/cuenta";
import { BotonAccion } from "@/componentes/accion";
import { Enlace } from "@/componentes/enlace";
import { CambiarClave, EditarPersonaje, ElegirIdiomas } from "@/componentes/miembros/personaje";
import { Salir } from "@/componentes/miembros/salir";
import { Cara, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { leer } from "@/lib/base";
import { titulo, traductor } from "@/lib/idioma/servidor";
import { sesion } from "@/lib/sesion";
import { roles } from "@/lib/textos";
import type { Personaje } from "@/lib/tipos";

export const generateMetadata = titulo("Mi cuenta");

const jugadas = (raids: number) => (raids === 0 ? "Sin raids todavía" : raids === 1 ? "Jugó 1 raid" : `Jugó ${raids} raids`);

export default async function Pagina() {
  const [{ personajes }, { usuario, beta }, t] = await Promise.all([leer<{ personajes: Personaje[] }>("pagina_cuenta"), sesion(), traductor()]);
  return (
    <>
      <Titulo escena="campamento" titulo={t("Mi cuenta")} bajada={<>{t("Entrás con el usuario")} <b>{usuario}</b>.</>}>
        <Enlace className="boton" href="/historial">{t("Mi historial")}</Enlace>
        <CambiarClave />
        <Salir />
      </Titulo>
      <div className="cuerpo">
        <Panel titulo={t("Mis personajes")} botones={<EditarPersonaje beta={beta} />}>
          <ul className="tarjetas">
            {personajes.map((uno) => (
              <Tarjeta key={uno.id} conMarca icono={<Cara clase={uno.clase} />} extra={<span className={`marca ${uno.principal ? "es-principal" : ""}`}>{t(uno.principal ? "Principal" : "Alt")}</span>} botones={
                <>
                  <EditarPersonaje beta={beta} personaje={uno} />
                  {!uno.principal && <BotonAccion clase="chico" accion={elegirPrincipal.bind(null, uno.id)}>Usar como principal</BotonAccion>}
                  {!uno.principal && <BotonAccion clase="chico" accion={quitarPersonaje.bind(null, uno.id)} pregunta={["¿Quitar este personaje de tu cuenta? Lo que ya jugó sigue en el historial.", "Quitar"]}>Quitar</BotonAccion>}
                </>
              }>
                <h3 className="nombre" data-clase={uno.clase}>{`${uno.nombre} ${uno.apellido ?? ""}`.trim()}</h3>
                <p>{t(`${uno.clase}, ${roles[uno.rol]}`)}</p>
                <p>{t(uno.falta_apellido ? "Falta el apellido" : jugadas(uno.raids))}</p>
              </Tarjeta>
            ))}
          </ul>
        </Panel>
        <Panel titulo={t("Idioma")}><ElegirIdiomas /></Panel>
      </div>
    </>
  );
}
