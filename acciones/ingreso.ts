"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { explicar, type Resultado } from "@/lib/base";
import { AVISO, GUIAS, RECORDAR } from "@/lib/galletas";
import { supabase } from "@/lib/supabase";
import type { CodigoAbierto } from "@/lib/tipos";

type Datos = Record<string, string>;

const NO_COINCIDEN = "El usuario o la contraseña no coinciden.";
const UN_ANIO = 60 * 60 * 24 * 365;

/**
 * Comprueba el usuario en la base, que lleva la cuenta de los intentos y dice con qué
 * dirección interna entra, y recién ahí abre la sesión. Devuelve qué falló, si algo falló.
 */
async function abrirSesion(usuario: string, clave: string, recordar: boolean): Promise<string | null> {
  const galletas = await cookies();
  if (recordar) {
    galletas.set(RECORDAR, "1", { path: "/", maxAge: UN_ANIO, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.PRUEBA_LOCAL });
  } else {
    galletas.delete(RECORDAR);
  }
  const cliente = await supabase();
  const { data: direccion, error } = await cliente.rpc("ingresar", { p_usuario: usuario, p_clave: clave });
  if (error) {
    return explicar("ingresar", error);
  }
  if (!direccion) {
    return NO_COINCIDEN;
  }
  const { error: falla } = await cliente.auth.signInWithPassword({ email: direccion, password: clave });
  if (falla) {
    console.error(`[ingreso] ${falla.status} ${falla.code}`);
    return falla.status === 429 ? "Esperá unos segundos y probá de nuevo." : falla.status === 400 ? NO_COINCIDEN : "No se pudo completar. Revisá tu conexión y probá de nuevo.";
  }
  return null;
}

/** Solo páginas de acá: el link lo pudo armar cualquiera. */
function destino(volver?: string): string {
  return volver && /^\/[a-z][a-z/-]*(\?[\w=&-]*)?$/.test(volver) ? volver : "/";
}

async function dejarAviso(texto: string) {
  (await cookies()).set(AVISO, texto, { path: "/", maxAge: 60, sameSite: "lax" });
}

export async function ingresar(datos: Datos, volver?: string): Promise<Resultado> {
  const falla = await abrirSesion(datos.usuario ?? "", datos.clave ?? "", datos.recordar === "on");
  if (falla) {
    return { bien: false, error: falla };
  }
  redirect(destino(volver));
}

/** Pide el ingreso a la guild. Mientras dura la beta, además entra en el momento. */
export async function registrar(datos: Datos): Promise<Resultado> {
  const cliente = await supabase();
  const { error } = await cliente.rpc("registrar", {
    p_usuario: datos.usuario, p_clave: datos.clave, p_personaje: datos.personaje, p_apellido: datos.apellido, p_clase: datos.clase,
    p_rol: datos.rol, p_mensaje: datos.mensaje ?? null, p_discord: datos.discord ?? null,
  });
  if (error) {
    return { bien: false, error: explicar("registrar", error) };
  }
  const { data: info } = await cliente.rpc("ingreso_info");
  if (!info?.beta) {
    await dejarAviso("Pedido enviado. Cuando un officer te acepte, entrá con ese usuario y contraseña.");
    redirect("/ingresar");
  }
  const falla = await abrirSesion(datos.usuario, datos.clave, false);
  if (falla) {
    return { bien: false, error: falla };
  }
  await dejarAviso("Ya sos parte de la guild. Probá todo lo que quieras.");
  redirect("/");
}

/** De quién es un código, y qué personajes tiene, para que elija su main. */
export async function abrirCodigo(codigo: string): Promise<Resultado<CodigoAbierto>> {
  const { data, error } = await (await supabase()).rpc("codigo_abrir", { p_codigo: codigo });
  return error ? { bien: false, error: explicar("codigo_abrir", error) } : { bien: true, datos: data as CodigoAbierto };
}

export async function usarCodigo(datos: Datos): Promise<Resultado> {
  const { data: usuario, error } = await (await supabase()).rpc("codigo_usar", {
    p_codigo: datos.codigo, p_nueva: datos.clave, p_personaje: datos.principal ? Number(datos.principal) : null, p_usuario: datos.usuario || null,
  });
  if (error) {
    return { bien: false, error: explicar("codigo_usar", error) };
  }
  const falla = await abrirSesion(usuario as string, datos.clave, datos.recordar === "on");
  if (falla) {
    return { bien: false, error: falla };
  }
  redirect("/");
}

export async function crearGm(datos: Datos): Promise<Resultado> {
  const { error } = await (await supabase()).rpc("crear_gm", {
    p_codigo: datos.codigo, p_usuario: datos.usuario, p_clave: datos.clave, p_personaje: datos.personaje, p_apellido: datos.apellido,
    p_clase: datos.clase, p_rol: datos.rol,
  });
  if (error) {
    return { bien: false, error: explicar("crear_gm", error) };
  }
  const falla = await abrirSesion(datos.usuario, datos.clave, false);
  if (falla) {
    return { bien: false, error: falla };
  }
  redirect("/");
}

/** Cierra la sesión de este dispositivo y lo olvida. */
export async function salir(): Promise<void> {
  await (await supabase()).auth.signOut({ scope: "local" });
  const galletas = await cookies();
  galletas.delete(RECORDAR);
  galletas.delete(GUIAS);
  redirect("/ingresar");
}
