"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { abrirRaid, enviarGrupos, guardarReservas, leerMensaje, responder, sumarExterno } from "@/acciones/raid";
import { cuando } from "@/lib/fechas";
import { useTextos } from "@/lib/idioma/cliente";
import { opcionesDeRespuesta, roles } from "@/lib/textos";
import type { PaginaRaid, Personaje, RaidAbierta, Reserva, Respuesta } from "@/lib/tipos";
import { Pie, useAccion } from "../accion";
import { SIN_CONEXION, useAvisos } from "../avisos";
import { Apellido, ConFallas, Entrada, Lista, Opciones, OpcionesDeClase, OpcionesDeRol, Parrafo, Tilde, useFormulario } from "../campos";
import { Reloj } from "../reloj";
import { Ventana } from "../ventana";

interface DatosDeRespuesta {
  raid: RaidAbierta;
  personajes: Personaje[];
}

export function Responder({ raid, personajes }: DatosDeRespuesta) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className={`boton ${raid.respuesta ? "" : "caliente"}`} onClick={() => setAbierta(true)}>{t(raid.respuesta ? "Cambiar mi respuesta" : "Responder")}</button>
      {abierta && <TuRespuesta raid={raid} personajes={personajes} elegida={raid.respuesta} alCerrar={() => setAbierta(false)} />}
    </>
  );
}

/** Las cuatro respuestas a mano. Tocar una no guarda nada: abre la ventana con esa ya elegida. */
export function RespuestasAMano({ raid, personajes }: DatosDeRespuesta) {
  const { t } = useTextos();
  const [elegida, setElegida] = useState<Respuesta | null>(null);
  return (
    <>
      <div className="a-mano" role="group" aria-label={t("Tu respuesta")}>
        {opcionesDeRespuesta.map(([valor, texto]) => (
          <button key={valor} type="button" className={raid.respuesta === valor ? "es-dada" : ""} data-icono={valor} onClick={() => setElegida(valor)}>{t(texto)}</button>
        ))}
      </div>
      {elegida && <TuRespuesta raid={raid} personajes={personajes} elegida={elegida} alCerrar={() => setElegida(null)} />}
    </>
  );
}

/** Se elige la respuesta y con qué personaje, y se guarda recién al confirmar. */
function TuRespuesta({ raid, personajes, elegida, alCerrar }: DatosDeRespuesta & { elegida: Respuesta | null; alCerrar: () => void }) {
  const { t } = useTextos();
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["respuesta", "personaje"]);
  const principal = personajes.find((uno) => uno.principal)?.id;
  return (
    <Ventana titulo="Tu respuesta" ancho={680} alCerrar={alCerrar} pie={<Pie boton="Confirmar" yendo={yendo} alCerrar={alCerrar} />}
      alMandar={(evento) => {
        const datos = formulario.leer(evento);
        if (datos) {
          hacer(() => responder(raid.id, datos), alCerrar);
        }
      }}>
      <div>
        <h3 className="pregunta">{t("¿Vas a")} {raid.raid}?</h3>
        <p className="suave">{t(cuando(raid.inicio))}{t(". Se guarda recién cuando confirmás.")}</p>
      </div>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Opciones nombre="respuesta" etiqueta="Tu respuesta" sinEtiqueta elegida={elegida} opciones={opcionesDeRespuesta.map(([valor, texto]) => ({ valor, texto, icono: valor }))} />
          <Opciones nombre="personaje" etiqueta="¿Con qué personaje?" elegida={raid.personaje_id ?? principal}
            opciones={personajes.map((uno) => ({ valor: uno.id, texto: uno.nombre, detalle: `${uno.clase}, ${roles[uno.rol]}`, clase: uno.clase, propio: true }))} />
          <Entrada nombre="comentario" etiqueta="Comentario para los officers" maxLength={200} placeholder="Opcional" defaultValue={raid.comentario ?? ""} />
        </div>
      </ConFallas>
    </Ventana>
  );
}

export function NuevaRaid({ opciones, inicio }: { opciones: NonNullable<PaginaRaid["opciones"]>; inicio: string }) {
  const { t } = useTextos();
  const enrutador = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["raid", "inicio", "cores"]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierta(true)}>{t("Nueva raid")}</button>
      {abierta && (
        <Ventana titulo="Nueva raid" alCerrar={cerrar} pie={<Pie boton="Abrir la anotación" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(evento) => {
            const datos = formulario.leer(evento);
            if (datos) {
              hacer(() => abrirRaid(datos), (id) => { cerrar(); enrutador.push(`/raid?ver=${id}`); });
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Lista nombre="raid" etiqueta="Raid" vacia="Elegí una" opciones={opciones.map(({ id, nombre, lugares }) => [id, `${nombre} (${lugares} lugares)`])} />
              <Entrada nombre="inicio" etiqueta="Día y hora" type="datetime-local" defaultValue={inicio} ayuda={<>{t("Es hora del servidor: ahora marca")} <Reloj />.</>} />
              <Lista nombre="cores" etiqueta="Cuántos cores salen" opciones={[1, 2, 3, 4].map((cuantos) => [cuantos, String(cuantos)])} ayuda="Si la guild va en más de un core a la vez, cada uno tiene sus grupos." />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}

export function SumarExterno({ evento, beta }: { evento: number; beta: boolean }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["personaje", "clase", "rol", ...(beta ? [] : ["apellido"])]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierta(true)}>{t("Sumar a alguien de afuera")}</button>
      {abierta && (
        <Ventana titulo="Sumar a alguien de afuera" ancho={680} alCerrar={cerrar} pie={<Pie boton="Sumar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(mandado) => {
            const datos = formulario.leer(mandado);
            if (datos) {
              hacer(() => sumarExterno(evento, datos), cerrar);
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Entrada nombre="personaje" etiqueta="Nombre del personaje" medida="medio" maxLength={40} />
              <Apellido beta={beta} />
              <OpcionesDeClase />
              <OpcionesDeRol />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}

/** El mensaje se arma con los grupos publicados. Se puede retocar antes de mandarlo. */
export function EnviarGrupos({ evento, discord }: { evento: number; discord: boolean }) {
  const { t } = useTextos();
  const avisos = useAvisos();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [hacer, yendo] = useAccion();
  const cerrar = () => setMensaje(null);

  async function abrir() {
    setLeyendo(true);
    await leerMensaje(evento).then(setMensaje, () => avisos.falla(SIN_CONEXION));
    setLeyendo(false);
  }

  return (
    <>
      <button type="button" className="boton" disabled={leyendo} onClick={abrir}>{t("Enviar")}</button>
      {mensaje !== null && (
        <Ventana titulo="Enviar los grupos" ancho={680} alCerrar={cerrar} pie={<Pie boton="Enviar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(mandado) => {
            const datos = new FormData(mandado.currentTarget);
            hacer(() => enviarGrupos(evento, String(datos.get("mensaje")), datos.get("discord") === "on"), cerrar);
          }}>
          <p className="suave">{t("A cada uno le llega un aviso en la app con su grupo. Este mensaje es para que lo pegues en el canal, o para mandarlo solo si Discord está conectado.")}</p>
          <div className="campos">
            <Parrafo nombre="mensaje" etiqueta="Mensaje para el canal" rows={12} maxLength={2000} defaultValue={mensaje} />
            {discord && <Tilde nombre="discord" etiqueta="Mandarlo también a Discord" />}
          </div>
        </Ventana>
      )}
    </>
  );
}

export function CopiarLink({ link, clase = "" }: { link: string; clase?: string }) {
  const { t } = useTextos();
  const avisos = useAvisos();
  const copiar = () => navigator.clipboard.writeText(link).then(() => avisos.listo("Link copiado."), () => avisos.falla("El navegador no dejó copiar el link. Abrí la lista y copialo de ahí."));
  return <button type="button" className={`boton ${clase}`} onClick={copiar}>{t("Copiar link")}</button>;
}

/**
 * softres.it no deja que otra página lo muestre adentro: en la computadora se abre en una
 * ventana al lado de la app y en el teléfono, en otra pestaña.
 */
export function HacerReservas({ link, hechas = false, clase }: { link: string; hechas?: boolean; clase: string }) {
  const { t } = useTextos();
  function abrir(evento: React.MouseEvent) {
    if (matchMedia("(min-width: 861px)").matches) {
      evento.preventDefault();
      const ancho = Math.min(1180, screen.availWidth - 80);
      const alto = Math.round(screen.availHeight * 0.86);
      const lugar = `left=${Math.round((screen.availWidth - ancho) / 2)},top=${Math.round((screen.availHeight - alto) / 3)}`;
      window.open(link, "_blank", `noopener,popup,width=${ancho},height=${alto},${lugar}`);
    }
  }
  return <a className={`boton ${clase}`} href={link} target="_blank" rel="noopener" onClick={abrir}>{t(hechas ? "Abrir la lista" : "Hacer mis SR")}</a>;
}

export function PonerLink({ evento, reserva, inicio }: { evento: number; reserva: Reserva; inicio: string }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton chico" onClick={() => setAbierta(true)}>{t(reserva.softres ? "Cambiar el link" : "Poner el link")}</button>
      {abierta && (
        <Ventana titulo="Link de SoftReserve" alCerrar={cerrar} pie={<Pie boton="Guardar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={({ currentTarget }) => {
            const link = String(new FormData(currentTarget).get("link"));
            hacer(() => guardarReservas(evento, reserva.id, link), cerrar);
          }}>
          <div>
            <h3 className="pregunta">{reserva.nombre}</h3>
            <p className="suave">{t(cuando(inicio))}</p>
          </div>
          <div className="campos">
            <Entrada nombre="link" etiqueta="Link de la raid en softres.it" type="url" maxLength={300} placeholder="https://softres.it/raid/" defaultValue={reserva.softres ?? ""}
              ayuda={<>{t("Creá la lista en")} <a href="https://softres.it/" target="_blank" rel="noopener">softres.it</a>{t(", con la edición Forever, y pegá acá su link. Si lo dejás vacío, se quita.")}</>} />
          </div>
        </Ventana>
      )}
    </>
  );
}
