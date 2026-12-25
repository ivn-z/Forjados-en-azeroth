import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabase } from "./supabase";

/** Lo que devuelve cada acción: o salió bien, con algo para decir, o la explicación de por qué no. */
export type Resultado<T = undefined> = { bien: true; mensaje?: string; datos: T } | { bien: false; error: string };

type Datos = Record<string, unknown>;

/** Lee lo que muestra una página. Sin sesión va al ingreso y sin permiso, a la página que lo explica. */
export async function leer<T>(funcion: string, datos: Datos = {}): Promise<T> {
  const { data, error, status } = await (await supabase()).rpc(funcion, datos);
  if (status === 401 || (!error && data === null)) {
    redirect("/ingresar");
  }
  if (error?.code === "42501") {
    redirect("/sin-permiso");
  }
  if (error) {
    anotar(funcion, error);
    throw new Error("No se pudo leer la información.");
  }
  return data as T;
}

/** Lo que falló, para quien lo está usando: la base explica lo que se puede arreglar (P0001) y calla lo demás. */
export function explicar(funcion: string, error: PostgrestError): string {
  if (error.code === "P0001") {
    return error.message;
  }
  if (error.code === "42501" || error.code?.startsWith("PGRST3")) {
    return "No tenés permiso para hacer esto.";
  }
  if (error.code === "22001") {
    return "Algo de lo que escribiste es demasiado largo.";
  }
  anotar(funcion, error);
  return "No se pudo completar. Revisá tu conexión y probá de nuevo.";
}

/** Llama a una función y, si algo no estaba bien, dice qué. */
export async function consultar<T>(funcion: string, datos: Datos = {}): Promise<Resultado<T>> {
  const { data, error, status } = await (await supabase()).rpc(funcion, datos);
  if (status === 401) {
    redirect("/ingresar");
  }
  return error ? { bien: false, error: explicar(funcion, error) } : { bien: true, datos: data as T };
}

/** Llama a una función que cambia algo y actualiza la página con cómo quedó. */
export async function hacer<T = undefined>(funcion: string, datos: Datos = {}, mensaje?: string | ((resultado: T) => string | undefined)): Promise<Resultado<T>> {
  const resultado = await consultar<T>(funcion, datos);
  if (resultado.bien) {
    revalidatePath("/", "layout");
    resultado.mensaje = typeof mensaje === "function" ? mensaje(resultado.datos) : mensaje;
  }
  return resultado;
}

function anotar(funcion: string, error: PostgrestError) {
  console.error(`[base] ${funcion}: ${error.code ?? ""} ${error.message}`);
}

/** El sitio desde el que se está mirando, para armar los links de las invitaciones. */
export async function sitio(): Promise<string> {
  const cabeceras = await headers();
  const lugar = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host");
  return `${cabeceras.get("x-forwarded-proto") ?? "http"}://${lugar}`;
}
