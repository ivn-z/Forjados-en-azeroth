import "server-only";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { cache } from "react";
import { IDIOMA, IDIOMA_ITEMS } from "../galletas";
import type { Idioma } from "../items";
import { decir } from "./ingles";

/** El idioma de la página y el de los ítems, que mientras no se elija es el mismo. */
export const idiomas = cache(async (): Promise<{ idioma: Idioma; items: Idioma }> => {
  const galletas = await cookies();
  const idioma = galletas.get(IDIOMA)?.value === "en" ? "en" : "es";
  const items = galletas.get(IDIOMA_ITEMS)?.value;
  return { idioma, items: items === "en" || items === "es" ? items : idioma };
});

/** La app se escribe en español. Con esto, cada texto sale en el idioma que eligió quien mira. */
export async function traductor(): Promise<(texto: string) => string> {
  const { idioma } = await idiomas();
  return idioma === "en" ? decir : (texto) => texto;
}

/** El título de la pestaña, en el idioma de quien mira. */
export function titulo(texto: string): () => Promise<Metadata> {
  return async () => ({ title: (await traductor())(texto) });
}
