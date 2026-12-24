import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { base } from "./entorno";
import { comoGuardar, RECORDAR, SESION } from "./galletas";

/** Habla con la base como la persona que tiene la sesión. No hay ninguna otra forma de hablar con ella. */
export async function supabase() {
  const galletas = await cookies();
  return createServerClient(base.url, base.clave, {
    cookieOptions: { name: SESION },
    cookies: {
      getAll: () => galletas.getAll(),
      setAll(nuevas) {
        try {
          const recordar = galletas.get(RECORDAR)?.value === "1";
          nuevas.forEach(({ name, value, options }) => galletas.set(name, value, comoGuardar(options, recordar)));
        } catch {
          // Mientras se arma una página no se pueden escribir cookies: la sesión ya la renovó proxy.ts.
        }
      },
    },
  });
}
