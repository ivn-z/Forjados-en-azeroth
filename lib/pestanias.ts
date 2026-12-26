import { cuando, diaYHora } from "./fechas.ts";
import type { Pestania } from "./tipos.ts";

/* Cómo se nombran las pestañas del banco del juego y cuándo se leyeron. */

/** El nombre que tiene en el juego, o su número si no le pusieron. */
export const nombreDePestania = ({ numero, nombre }: Pick<Pestania, "numero" | "nombre">, t: (texto: string) => string) => nombre ?? t(`Pestaña ${numero}`);

export const leidas = <T extends { leida_el: string | null }>(pestanias: T[]) => pestanias.filter((una) => una.leida_el);

/** La última que se leyó, o undefined si no se leyó ninguna. */
export function ultimaLectura<T extends { leida_el: string | null }>(pestanias: T[]): T | undefined {
  return leidas(pestanias).sort((una, otra) => Date.parse(otra.leida_el!) - Date.parse(una.leida_el!))[0];
}

interface Lectura {
  leida_el: string | null;
  personaje: string | null;
}

/** "Leído en el juego el sábado 26/12 a las 18:00 hora del servidor con Dromek." */
export const comoSeLeyo = ({ leida_el, personaje }: Lectura) => `Leído en el juego el ${cuando(leida_el!).toLowerCase()} con ${personaje}.`;

/** "26/12 a las 18:00 hora del servidor, con Dromek" */
export const lecturaCorta = ({ leida_el, personaje }: Lectura) => `${diaYHora(leida_el!)}, con ${personaje}`;

/** En cuáles está un ítem: "pestaña Pociones" o "pestañas Pociones, 3". Vacío si no se lo vio en ninguna. */
export function dondeEsta(item: number, pestanias: Pestania[]): string {
  const suyas = pestanias.filter((una) => item in una.items).map(({ numero, nombre }) => nombre ?? numero);
  return suyas.length ? `${suyas.length === 1 ? "pestaña" : "pestañas"} ${suyas.join(", ")}` : "";
}
