import { calidades } from "./textos.ts";
import type { ItemHallado } from "./tipos.ts";

export type Idioma = "es" | "en";

/** El nombre en el idioma elegido. Si no tiene uno en inglés, el que haya. */
export const nombreEn = (idioma: Idioma, nombre: string, ingles: string | null) => (idioma === "en" && ingles) || nombre;

const ICONOS = "https://wow.zamimg.com/images/wow/icons/large/";
const FICHAS = "https://nether.wowhead.com/forever/";

/** El link de Wowhead de un ítem y lo que necesita su ficha para mostrarse al pasar por encima. */
export function ficha(numero: number, idioma: Idioma) {
  const ingles = idioma === "en";
  return {
    href: `https://www.wowhead.com/forever/${ingles ? "" : "mx/"}item=${numero}`,
    "data-wowhead": `item=${numero}&domain=${ingles ? "forever" : "mx.forever"}`,
    target: "_blank",
    rel: "noopener",
  };
}

/** El nombre de un ícono, sin la dirección ni la extensión, que es como lo guarda la base. */
export function nombreDeIcono(direccion: string | null | undefined): string | null {
  return /([\w-]+)\.jpg$/.exec(direccion ?? "")?.[1] ?? null;
}

interface FichaDeWowhead {
  name?: string;
  quality?: number;
  icon?: string;
  tooltip?: string;
}

/** Lee en Wowhead un ítem que no está en el catálogo, en los dos idiomas. Corre en el navegador. */
export async function leerItem(numero: number): Promise<ItemHallado | null> {
  const [mx, en] = await Promise.all(["mx/", ""].map(async (lugar): Promise<FichaDeWowhead | null> => {
    try {
      const respuesta = await fetch(`${FICHAS}${lugar}tooltip/item/${numero}`, { signal: AbortSignal.timeout(8000) });
      return respuesta.ok ? await respuesta.json() : null;
    } catch {
      return null;
    }
  }));
  const suya = mx?.name ? mx : en;
  if (!suya?.name) {
    return null;
  }
  const limpio = (nombre: string) => nombre.replace(/^\[(.+)\]$/, "$1");
  return {
    id: null,
    id_juego: numero,
    nombre: limpio(suya.name),
    nombre_en: limpio(en?.name ?? suya.name),
    calidad: calidades[suya.quality ?? 1] ?? "COMUN",
    tipo: /<table width="100%">/.test(suya.tooltip ?? "") ? "EQUIPO" : "OTROS",
    icono: suya.icon ? `${ICONOS}${suya.icon}.jpg` : null,
    hay: 0,
  };
}

/** Lee varios en Wowhead, de a ocho por vez. Los que no encuentra no vienen. */
export async function leerItems(numeros: number[]): Promise<ItemHallado[]> {
  const leidos: ItemHallado[] = [];
  for (let desde = 0; desde < numeros.length; desde += 8) {
    const estos = await Promise.all(numeros.slice(desde, desde + 8).map(leerItem));
    leidos.push(...estos.filter((uno) => uno !== null));
  }
  return leidos;
}

/** El número de un ítem, si lo que se escribió es un número o un link de Wowhead. */
export function numeroDeItem(texto: string): number | null {
  const numero = /item[=:](\d+)/.exec(texto)?.[1] ?? /^(\d{3,})$/.exec(texto.trim())?.[1];
  return numero ? Number(numero) : null;
}

export interface Renglon {
  n: number;
  id?: number;
  nombre: string;
  cantidad: number;
}

/** Lee una lista de cualquier addon: "13444, Major Mana Potion, 20", "Major Mana Potion x20", links del juego... */
export function leerLista(texto: string): Renglon[] {
  const renglones: Renglon[] = [];
  texto.split(/\r?\n/).forEach((linea) => {
    const limpia = linea.replace(/"/g, "").trim();
    const numero = (/item[:=](\d+)/.exec(limpia) ?? /^(\d{3,6})\s*[,;\t:]/.exec(limpia))?.[1];
    let resto = limpia.replace(/\|c\w{8}|\|H[^|]*\|h|\|h|\|r/g, " ").replace(/\[[^\]]+\]/, " ").replace(/https?:\S+|item[:=]\d+[:\d-]*/g, " ");
    if (numero) {
      resto = resto.replace(new RegExp(`^\\s*${numero}\\s*[,;\\t:]`), " ");
    }
    const cantidad = /(?:^|[\s,;:x×(])(\d+)\s*[)x×]?\s*$/i.exec(resto) ?? /^\s*(\d+)\s*[x×]?\s+/i.exec(resto);
    if (cantidad) {
      resto = resto.replace(cantidad[0], " ");
    }
    const nombre = (/\[([^\]]+)\]/.exec(limpia)?.[1] ?? resto)
      .replace(/^[\s,;:*•-]+|[\s,;:×(-]*(?:[\s,;:(-]x)?[\s,;:×(-]*$/gi, "").trim();
    if ((nombre && cantidad) || numero) {
      renglones.push({ n: renglones.length + 1, id: numero ? Number(numero) : undefined, nombre: nombre || `Ítem ${numero}`, cantidad: cantidad ? Number(cantidad[1]) : 1 });
    }
  });
  return renglones;
}
