"use client";

import { useSyncExternalStore } from "react";
import { queHoraEs } from "@/lib/fechas";

function cadaSegundo(avisar: () => void) {
  const reloj = setInterval(avisar, 1000);
  return () => clearInterval(reloj);
}

/** La hora del servidor del juego, que sigue corriendo. `ahora` es la que se ve mientras la página carga. */
export function Reloj({ ahora = "" }: { ahora?: string }) {
  return <time>{useSyncExternalStore(cadaSegundo, () => queHoraEs(), () => ahora)}</time>;
}
