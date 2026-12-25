import type { CookieOptions } from "@supabase/ssr";

/** La sesión. Con nombre propio: el de fábrica lleva el identificador del proyecto de Supabase. */
export const SESION = "sesion";
/** Dice si la persona pidió que la recuerden en este dispositivo. */
export const RECORDAR = "recordar";
export const IDIOMA = "idioma";
export const IDIOMA_ITEMS = "items";
/** Un mensaje para mostrar en la página que viene. */
export const AVISO = "aviso";

/** Las últimas guías que se vieron en este dispositivo: "12.1766678400-8.1766590000", cada una con su hora. */
export const GUIAS = "guias";

export interface GuiaVista {
  id: number;
  cuando: number;
}

export function leerGuias(galleta: string | undefined): GuiaVista[] {
  return (galleta ?? "").split("-").map((una) => /^(\d{1,9})\.(\d{1,10})$/.exec(una)).filter((una) => una !== null)
    .map(([, id, segundos]) => ({ id: Number(id), cuando: Number(segundos) * 1000 }));
}

/** La galleta con una guía más, adelante de todo. Quedan las tres últimas. */
export function sumarGuia(galleta: string | undefined, id: number, ahora: number): string {
  return [{ id, cuando: ahora }, ...leerGuias(galleta).filter((una) => una.id !== id)].slice(0, 3)
    .map((una) => `${una.id}.${Math.floor(una.cuando / 1000)}`).join("-");
}

const UN_MES = 60 * 60 * 24 * 30;

/**
 * Las cookies de la sesión no las puede leer ningún script. Si la persona no pidió que la
 * recuerden, se van al cerrar el navegador; si lo pidió, duran un mes desde la última visita.
 */
export function comoGuardar(opciones: CookieOptions, recordar: boolean): CookieOptions {
  const borrar = opciones.maxAge === 0;
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.PRUEBA_LOCAL,
    ...(borrar ? { maxAge: 0 } : recordar ? { maxAge: UN_MES } : {}),
  };
}
