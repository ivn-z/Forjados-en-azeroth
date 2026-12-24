"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { IDIOMA, IDIOMA_ITEMS } from "@/lib/galletas";
import { useTextos } from "@/lib/idioma/cliente";
import type { Idioma } from "@/lib/items";

/** Guarda el idioma en este dispositivo y vuelve a pedir la página en ese idioma. */
export function useIdioma() {
  const enrutador = useRouter();
  const [, empezar] = useTransition();
  function elegir(cual: typeof IDIOMA | typeof IDIOMA_ITEMS, idioma: Idioma) {
    document.cookie = `${cual}=${idioma}; path=/; max-age=31536000; samesite=lax`;
    empezar(() => enrutador.refresh());
  }
  return { pagina: (idioma: Idioma) => elegir(IDIOMA, idioma), items: (idioma: Idioma) => elegir(IDIOMA_ITEMS, idioma) };
}

/** En el ingreso, donde todavía no hay menú. */
export function BotonesDeIdioma() {
  const { t, idioma } = useTextos();
  const elegir = useIdioma();
  return (
    <div className="idiomas" role="group" aria-label={t("Idioma")}>
      <button type="button" lang="es" aria-pressed={idioma === "es"} onClick={() => elegir.pagina("es")}>Español</button>
      <button type="button" lang="en" aria-pressed={idioma === "en"} onClick={() => elegir.pagina("en")}>English</button>
    </div>
  );
}
