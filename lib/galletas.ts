import type { CookieOptions } from "@supabase/ssr";

/** La sesión. Con nombre propio: el de fábrica lleva el identificador del proyecto de Supabase. */
export const SESION = "sesion";
/** Dice si la persona pidió que la recuerden en este dispositivo. */
export const RECORDAR = "recordar";
export const IDIOMA = "idioma";
export const IDIOMA_ITEMS = "items";
/** Un mensaje para mostrar en la página que viene. */
export const AVISO = "aviso";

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
