/* Las fechas llegan en UTC y se muestran siempre en la hora del servidor del juego, esté donde esté quien mira. */
/** El reloj del juego marca la hora del centro de Estados Unidos: tres horas menos que la argentina, o dos cuando allá es verano. */
export const ZONA = "America/Chicago";
const SERVIDOR = "hora del servidor";

interface Partes {
  dia: string;
  numero: number;
  mes: number;
  anio: number;
  hora: string;
}

const formato = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA, weekday: "long", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function partes(fecha: string | Date): Partes {
  const texto = Object.fromEntries(formato.formatToParts(new Date(fecha)).map((parte) => [parte.type, parte.value]));
  return { dia: texto.weekday, numero: Number(texto.day), mes: Number(texto.month), anio: Number(texto.year), hora: `${texto.hour}:${texto.minute}` };
}

const dos = (numero: number) => String(numero).padStart(2, "0");
const enMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** "sábado 26/12" */
export function dia(fecha: string): string {
  const { dia: nombre, numero, mes } = partes(fecha);
  return `${nombre} ${numero}/${mes}`;
}

/** "sábado 26/12, 18:00", para las listas: ahí el reloj del servidor está a la vista. */
export function diaConHora(fecha: string): string {
  return `${dia(fecha)}, ${partes(fecha).hora}`;
}

/** "Sábado 26/12 a las 18:00 hora del servidor" */
export function cuando(fecha: string): string {
  return `${enMayuscula(dia(fecha))} a las ${partes(fecha).hora} ${SERVIDOR}`;
}

/** "Sábado 26/12/2026 a las 18:00 hora del servidor" */
export function cuandoFue(fecha: string): string {
  const { anio, hora } = partes(fecha);
  return `${enMayuscula(dia(fecha))}/${anio} a las ${hora} ${SERVIDOR}`;
}

/** "26/12/2026". Las que son solo un día, como la de alta, vienen sin hora y no se corren de huso. */
export function fecha(valor: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return valor.split("-").reverse().join("/");
  }
  const { numero, mes, anio } = partes(valor);
  return `${dos(numero)}/${dos(mes)}/${anio}`;
}

/** "26/12" */
export function diaMes(valor: string): string {
  return fecha(valor).slice(0, 5);
}

/** "26/12 a las 18:00 hora del servidor" */
export function diaYHora(valor: string): string {
  return `${diaMes(valor)} a las ${partes(valor).hora} ${SERVIDOR}`;
}

/** Cuánto falta para una raid: ", es hoy", ", es mañana" o ", faltan 3 días". */
export function falta(inicio: string, ahora: Date = new Date()): string {
  const { numero, mes, anio } = partes(inicio);
  const hoy = partes(ahora);
  const dias = Math.round((Date.UTC(anio, mes - 1, numero) - Date.UTC(hoy.anio, hoy.mes - 1, hoy.numero)) / 86400000);
  return dias < 0 ? "" : dias === 0 ? ", es hoy" : dias === 1 ? ", es mañana" : `, faltan ${dias} días`;
}

/** Qué día es: "Viernes 25/12". */
export function queDiaEs(ahora: Date = new Date()): string {
  return enMayuscula(dia(ahora.toISOString()));
}

/** Qué hora marca ahora el reloj del juego: "17:46". */
export function queHoraEs(ahora: Date = new Date()): string {
  return partes(ahora).hora;
}

/** Hoy a las 18:00, que en Argentina son las nueve de la noche, como lo pide un campo de fecha y hora. Si ya pasaron, mañana. */
export function proximaNoche(ahora: Date = new Date()): string {
  const { numero, mes, anio } = partes(new Date(ahora.getTime() + 6 * 3600000));
  return `${anio}-${dos(mes)}-${dos(numero)}T18:00`;
}

/** Cuánto atrasa el reloj del juego contra UTC. Depende de la fecha: allá hay horario de verano. */
function atraso(momento: number): number {
  const { numero, mes, anio, hora } = partes(new Date(momento));
  return momento - Date.parse(`${String(anio).padStart(4, "0")}-${dos(mes)}-${dos(numero)}T${hora}Z`);
}

/** Lo que se escribió en un campo de fecha y hora, que es hora del servidor, como lo guarda la base. */
export function desdeCampo(valor: string): string | null {
  const escrita = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? Date.parse(`${valor}Z`) : NaN;
  return Number.isNaN(escrita) ? null : new Date(escrita + atraso(escrita + atraso(escrita))).toISOString();
}
