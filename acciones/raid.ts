"use server";

import { consultar, hacer, leer, type Resultado } from "@/lib/base";
import { desdeCampo } from "@/lib/fechas";
import type { EstadoAsistencia, ItemHallado } from "@/lib/tipos";
import { nombreDeIcono } from "@/lib/items";

type Datos = Record<string, string>;

export async function abrirRaid(datos: Datos): Promise<Resultado<number>> {
  return hacer<number>("raid_abrir", { p_raid: Number(datos.raid), p_inicio: desdeCampo(datos.inicio), p_cores: Number(datos.cores) }, "Raid abierta: la guild ya se puede anotar.");
}

export async function responder(evento: number, datos: Datos) {
  return hacer("raid_responder", {
    p_evento: evento, p_respuesta: datos.respuesta, p_comentario: datos.comentario, p_personaje: datos.personaje ? Number(datos.personaje) : null,
  }, "Listo, tu respuesta quedó guardada.");
}

export async function leerAviso(aviso: number) {
  return hacer("aviso_leer", { p_aviso: aviso });
}

/* Los grupos */

/** Sin grupo ni posición, lo deja sin ubicar. */
export async function mover(evento: number, personaje: number, grupo: number | null, posicion: number | null) {
  return hacer("grupos_mover", { p_evento: evento, p_personaje: personaje, p_grupo: grupo, p_posicion: posicion });
}

export async function vaciarGrupos(evento: number) {
  return hacer("grupos_vaciar", { p_evento: evento }, "Grupos vacíos.");
}

export async function deshacerVaciado(evento: number) {
  return hacer("grupos_deshacer", { p_evento: evento }, "Los grupos volvieron a como estaban.");
}

export async function publicarGrupos(evento: number) {
  return hacer("grupos_publicar", { p_evento: evento }, "Publicado: la guild ya ve estos grupos. Falta enviarlos para que les llegue el aviso.");
}

export async function descartarCambios(evento: number) {
  return hacer("grupos_descartar", { p_evento: evento }, "Los grupos volvieron a como los ve la guild.");
}

export async function anotarA(evento: number, personaje: number) {
  return hacer("raid_anotar_a", { p_evento: evento, p_personaje: personaje }, "Anotado. Ya está en la lista para ubicar.");
}

export async function sumarExterno(evento: number, datos: Datos) {
  return hacer("raid_sumar_externo", { p_evento: evento, p_nombre: datos.personaje, p_apellido: datos.apellido, p_clase: datos.clase, p_rol: datos.rol }, "Sumado: ya está para ubicar en un grupo.");
}

export async function cancelarRaid(evento: number) {
  return hacer("raid_cancelar", { p_evento: evento }, "Raid cancelada.");
}

export async function leerMensaje(evento: number): Promise<string> {
  return leer<string>("grupos_mensaje", { p_evento: evento });
}

/** Le avisa a cada uno y, si se pide, manda el mensaje a Discord. Que falle Discord no deshace los avisos. */
export async function enviarGrupos(evento: number, mensaje: string, aDiscord: boolean): Promise<Resultado<number>> {
  const enviado = await hacer<number>("grupos_enviar", { p_evento: evento });
  if (!enviado.bien) {
    return enviado;
  }
  const discord = aDiscord ? await hacer<string | null>("discord_publicar", { p_mensaje: mensaje }) : null;
  const falla = discord && (discord.bien ? discord.datos : discord.error);
  return { ...enviado, mensaje: `Listo. Avisos nuevos: ${enviado.datos}. ${falla ?? ""}`.trim() };
}

/* SoftReserve */

/** Al guardar el link se lee la lista enseguida: si está mal, se ve ahí mismo. */
export async function guardarReservas(evento: number, core: number, url: string) {
  const link = url.trim() || null;
  const guardado = await hacer("reservas_guardar", { p_core: core, p_url: link }, link ? "Link guardado: la guild ya puede reservar." : "Link quitado.");
  if (guardado.bien && link) {
    await consultar("reservas_revisar", { p_evento: evento, p_ya: true });
  }
  return guardado;
}

/** Alguien avisa que ya reservó. Antes se mira la lista, por si ya está ahí; si no, queda lo que dijo y se le deja de recordar. */
export async function reservasHechas(evento: number) {
  await consultar("reservas_revisar", { p_evento: evento, p_ya: true });
  return hacer("reservas_hechas", { p_evento: evento }, "Listo, tus SR quedan como hechos.");
}

/* Asistencia, loot y resultados */

export async function tomarAsistencia(evento: number, personaje: number, estado: EstadoAsistencia) {
  return hacer("asistencia_tomar", { p_evento: evento, p_personaje: personaje, p_estado: estado });
}

export async function completarAsistencia(evento: number) {
  return hacer("asistencia_completar", { p_evento: evento }, "Listo: los que faltaban quedaron ausentes o en banca.");
}

export async function importarAsistencia(evento: number, nombres: string) {
  return hacer<{ cargados: number; sin_reconocer: string | null }>("asistencia_importar", { p_evento: evento, p_nombres: nombres },
    ({ cargados, sin_reconocer: dudosos }) => `Presentes: ${cargados}.${dudosos ? ` No reconocí a: ${dudosos}.` : ""}`);
}

export async function cerrarRaid(evento: number) {
  return hacer("raid_cerrar", { p_evento: evento }, "Raid cerrada. Ya está en el historial de cada uno.");
}

/** El ítem puede ser uno elegido del buscador o, si no se eligió ninguno, lo que se escribió. */
export async function cargarLoot(evento: number, datos: Datos, item: ItemHallado | null) {
  return hacer("loot_cargar", {
    p_evento: evento, p_personaje: Number(datos.personaje), p_item: item?.nombre ?? datos.item, p_calidad: item?.calidad ?? "EPICO", p_jefe: datos.jefe || null,
    p_id_juego: item?.id_juego ?? null, p_icono: nombreDeIcono(item?.icono), p_ingles: item?.nombre_en ?? null,
  }, "Loot cargado.");
}

export async function anularLoot(loot: number) {
  return hacer("loot_anular", { p_loot: loot }, "Loot quitado.");
}

export async function guardarResultado(evento: number, core: number, datos: Datos) {
  return hacer("resultado_guardar", { p_evento: evento, p_core: core, p_jefes_muertos: Number(datos.jefes), p_log: datos.log.trim() || null }, "Resultado guardado.");
}
