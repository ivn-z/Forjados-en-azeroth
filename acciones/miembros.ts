"use server";

import { redirect } from "next/navigation";
import { hacer, leer, sitio, type Resultado } from "@/lib/base";
import type { Codigo, Nota, Permiso, Rango, Rol } from "@/lib/tipos";

type Datos = Record<string, string>;

export interface PersonajeNuevo {
  nombre: string;
  apellido: string;
  clase: string;
  rol: Rol;
}

/** El código recién creado y el link para mandarlo. */
export type Invitacion = Codigo & { link: string };

async function conLink(resultado: Resultado<Codigo>): Promise<Resultado<Invitacion>> {
  // El código va después del #: esa parte de la dirección no viaja al servidor ni queda en ningún registro.
  return resultado.bien ? { ...resultado, datos: { ...resultado.datos, link: `${await sitio()}/invitacion#${resultado.datos.codigo}` } } : resultado;
}

/** Invita a alguien nuevo o, si se dice quién, a alguien que ya está en la guild y todavía no entró. */
export async function invitar(personajes: PersonajeNuevo[], rango: Rango | null, miembro: number | null) {
  return conLink(await hacer<Codigo>("miembro_invitar", { p_personajes: personajes, p_rango: rango, p_miembro: miembro }));
}

export async function aceptarIngreso(miembro: number, rango: string) {
  return hacer("ingreso_aceptar", { p_miembro: miembro, p_rango: rango }, "Ya es parte de la guild y puede entrar con su usuario.");
}

export async function rechazarIngreso(miembro: number) {
  return hacer("ingreso_rechazar", { p_miembro: miembro }, "Pedido rechazado.");
}

export async function darDeBaja(miembro: number, motivo: string) {
  return hacer("miembro_dar_baja", { p_miembro: miembro, p_motivo: motivo.trim() || null }, "Baja registrada. Su historial queda guardado y ya no puede entrar a la app.");
}

export async function reincorporar(miembro: number) {
  return hacer("miembro_reincorporar", { p_miembro: miembro }, "De vuelta en la guild.");
}

export async function leerNotas(miembro: number): Promise<Nota[]> {
  return leer<Nota[]>("notas_ver", { p_miembro: miembro });
}

export async function guardarNota(miembro: number, texto: string) {
  return hacer("nota_guardar", { p_miembro: miembro, p_texto: texto }, "Nota guardada.");
}

/* Cuentas y permisos */

export async function generarCodigo(cuenta: number) {
  return conLink(await hacer<Codigo>("cuenta_codigo", { p_cuenta: cuenta }));
}

export async function bloquear(cuenta: number, bloquearla: boolean) {
  return hacer("cuenta_bloquear", { p_cuenta: cuenta, p_bloquear: bloquearla }, bloquearla ? "Cuenta bloqueada." : "Cuenta desbloqueada.");
}

export async function cambiarRango(miembro: number, rango: string) {
  return hacer("rango_cambiar", { p_miembro: miembro, p_rango: rango }, "Rango cambiado.");
}

export async function cambiarPermiso(cuenta: number, codigo: Permiso, dar: boolean) {
  return hacer(dar ? "permiso_dar" : "permiso_quitar", { p_cuenta: cuenta, p_codigo: codigo });
}

export async function cambiarBeta(abrir: boolean) {
  return hacer("beta_cambiar", { p_abrir: abrir }, abrir ? "La beta está abierta." : "La beta terminó. Cada uno volvió al rango que tenía.");
}

export async function conectarDiscord(datos: Datos) {
  return hacer("discord_conectar", { p_url: datos.url.trim() }, "Discord conectado.");
}

export async function probarDiscord() {
  return hacer<string | null>("discord_publicar", { p_mensaje: "Prueba desde la app de la guild." }, (falla) => falla ?? "Mensaje enviado. Fijate en el canal.");
}

/** El GM mira la app como la ve otra persona, sin poder tocar nada. Con null, vuelve a la suya. */
export async function verComo(cuenta: number | null): Promise<Resultado> {
  const resultado = await hacer("ver_como", { p_cuenta: cuenta });
  if (resultado.bien) {
    redirect("/raid");
  }
  return resultado;
}
