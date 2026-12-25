"use client";

import { useLayoutEffect } from "react";
import { GUIAS, sumarGuia } from "@/lib/galletas";

/** Anota en este dispositivo que se vio esta guía, para tenerla a mano en el inicio. */
export function RecordarGuia({ id }: { id: number }) {
  // Apenas aparece: los otros efectos esperan a que termine el paso de una página a la otra, y se puede salir antes.
  useLayoutEffect(() => {
    const antes = document.cookie.split("; ").find((una) => una.startsWith(`${GUIAS}=`))?.slice(GUIAS.length + 1);
    document.cookie = `${GUIAS}=${sumarGuia(antes, id, Date.now())}; path=/; max-age=31536000; samesite=lax`;
  }, [id]);
  return null;
}
