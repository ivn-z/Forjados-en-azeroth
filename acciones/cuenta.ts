"use server";

import { hacer, type Resultado } from "@/lib/base";

type Datos = Record<string, string>;

export async function guardarPersonaje(personaje: number | null, datos: Datos) {
  const suyos = { p_nombre: datos.nombre, p_apellido: datos.apellido || null, p_clase: datos.clase, p_rol: datos.rol };
  return personaje ? hacer("personaje_corregir", { p_personaje: personaje, ...suyos }, "Personaje guardado.") : hacer("personaje_agregar", suyos, "Personaje guardado.");
}

export async function elegirPrincipal(personaje: number) {
  return hacer("personaje_elegir", { p_personaje: personaje }, "Listo: ahora es tu personaje principal.");
}

export async function quitarPersonaje(personaje: number) {
  return hacer("personaje_quitar", { p_personaje: personaje }, "Personaje quitado.");
}

/** Cambia la contraseña y cierra las sesiones de los otros dispositivos. */
export async function cambiarClave(datos: Datos): Promise<Resultado<string | null>> {
  const resultado = await hacer<string | null>("clave_cambiar", { p_actual: datos.actual, p_nueva: datos.clave }, "Contraseña cambiada. En tus otros dispositivos hay que volver a entrar.");
  return resultado.bien && resultado.datos ? { bien: false, error: resultado.datos } : resultado;
}
