/* Lo que el addon ForjadosSync leyó del banco del juego. La forma está explicada en docs/ADDON_FORJADOSSYNC.md. */

export interface Captura {
  esquema: number;
  version: string;
  hermandad: string;
  reino: string;
  personaje: string;
  /** Segundos desde 1970, con la hora del servidor del juego. */
  hora: number;
  total: number;
  /** Una que no se leyó viene sin hora ni casillas. Cada casilla es su lugar, el número del ítem y cuántos hay. */
  pestanias: { n: number; nombre: string; hora?: number; personaje?: string; casillas?: [number, number, number][] }[];
  /** Por su número: el nombre en el idioma del juego, la calidad y el ícono. */
  items: Record<string, [string, number, number]>;
}

const MARCA = "ForjadosSync:";
const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t" };

const esNuestra = ({ hermandad }: Captura) => /^\s*forjados en azeroth\s*$/i.test(String(hermandad).normalize("NFD").replace(/\p{M}/gu, ""));

/** Un texto como lo guarda el juego en sus archivos, sin las barras. */
function deLua(texto: string): string {
  return texto.replace(/\\(\d{1,3}|[^])/g, (_todo, signo: string) => (/^\d/.test(signo) ? String.fromCharCode(Number(signo)) : ESCAPES[signo] ?? signo));
}

function leer(texto: string): Captura | null {
  try {
    const leida = JSON.parse(texto.slice(MARCA.length, texto.lastIndexOf("}") + 1));
    return typeof leida === "object" && Array.isArray(leida.pestanias) ? leida : null;
  } catch {
    return null;
  }
}

/** Si en ese texto hay algo del addon, aunque esté cortado. */
export const esDelAddon = (texto: string) => texto.includes(`${MARCA}{`);

/**
 * Saca la captura del texto que se copió en el juego o del archivo ForjadosSync.lua que queda en WTF. Si en
 * el archivo hay de varias guilds va la nuestra y, si no está, la última. Null si no hay ninguna entera.
 */
export function leerCaptura(texto: string): Captura | null {
  const textos = texto.includes("ForjadosSyncDB")
    ? [...texto.matchAll(/"(ForjadosSync:[^"\\]*(?:\\[^][^"\\]*)*)"/g)].map(([, suyo]) => deLua(suyo))
    : esDelAddon(texto) ? [texto.slice(texto.indexOf(`${MARCA}{`))] : [];
  const capturas = textos.map(leer).filter((una) => una !== null);
  return capturas.sort((una, otra) => Number(esNuestra(otra)) - Number(esNuestra(una)) || otra.hora - una.hora)[0] ?? null;
}
