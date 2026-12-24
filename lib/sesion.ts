import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { leer } from "./base";
import { supabase } from "./supabase";
import type { Permiso, Sesion } from "./tipos";

/** Quién está mirando. Se pregunta una sola vez por página. */
export const sesion = cache(() => leer<Sesion>("sesion"));

/** Lo mismo, pero sin mandar a nadie al ingreso: null si no hay sesión. */
export async function sesionSiHay(): Promise<Sesion | null> {
  const { data } = await (await supabase()).rpc("sesion");
  return (data as Sesion | null) ?? null;
}

/**
 * Para no dibujar una página que la base igual va a negar. La regla que vale es la de la
 * base: esto solo evita el viaje.
 */
export async function exigir(...permisos: Permiso[]): Promise<Sesion> {
  const quien = await sesion();
  if (!permisos.some((permiso) => quien.permisos.includes(permiso))) {
    redirect("/sin-permiso");
  }
  return quien;
}
