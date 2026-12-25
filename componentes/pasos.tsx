import { ViewTransition, type ReactNode } from "react";

/*
 * Cómo se pasa de una página a otra. El navegador saca una foto de antes y otra de después y
 * las funde; los tiempos y el movimiento están al final de estilos/base.css. Donde el navegador
 * no sabe hacerlo, la página cambia de golpe, como siempre.
 */

/** Lo que lleva un link que deja en la misma pantalla y muestra otra cosa: otra raid, otra persona. */
export const MISMA_PANTALLA = ["misma-pantalla"];

/** A otra pantalla: la que estaba se apaga y la nueva sube apenas. En la misma pantalla, se funden. */
export function OtraPantalla({ children }: { children: ReactNode }) {
  return <ViewTransition enter="llega" exit="se-va" update={{ [MISMA_PANTALLA[0]]: "se-funde", default: "none" }} default="none">{children}</ViewTransition>;
}

/** A otra parte de la misma sección: se funden, así el título y las partes quedan quietos. */
export function OtraParte({ de, children }: { de: string; children: ReactNode }) {
  return <ViewTransition name={`parte-${de}`} share="se-funde" default="none">{children}</ViewTransition>;
}
