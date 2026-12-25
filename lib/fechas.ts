/* Las fechas llegan en UTC y se muestran siempre con la hora de Argentina, estén donde estén el servidor y quien mira. */
export const ZONA = "America/Argentina/Buenos_Aires";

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

/** "Sábado 26/12 a las 21:00" */
export function cuando(fecha: string): string {
  return `${enMayuscula(dia(fecha))} a las ${partes(fecha).hora}`;
}

/** "Sábado 26/12/2026" */
export function diaCompleto(fecha: string): string {
  return `${enMayuscula(dia(fecha))}/${partes(fecha).anio}`;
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

/** "26/12 a las 21:00" */
export function diaYHora(valor: string): string {
  return `${diaMes(valor)} a las ${partes(valor).hora}`;
}

/** Cuántos días faltan, como los cuenta la gente: a la una de la mañana ya es el día siguiente. Lo que pasó da negativo. */
function diasHasta(fecha: string, ahora: Date): number {
  const { numero, mes, anio } = partes(fecha);
  const hoy = partes(ahora);
  return Math.round((Date.UTC(anio, mes - 1, numero) - Date.UTC(hoy.anio, hoy.mes - 1, hoy.numero)) / 86400000);
}

/** Cuánto falta para una raid: ", es hoy", ", es mañana" o ", faltan 3 días". */
export function falta(inicio: string, ahora: Date = new Date()): string {
  const dias = diasHasta(inicio, ahora);
  return dias < 0 ? "" : dias === 0 ? ", es hoy" : dias === 1 ? ", es mañana" : `, faltan ${dias} días`;
}

/** Cuándo se hizo algo: "hoy", "ayer" o "22/12". */
export function hace(cuando: string, ahora: Date = new Date()): string {
  const dias = diasHasta(cuando, ahora);
  return dias >= 0 ? "hoy" : dias === -1 ? "ayer" : diaMes(cuando);
}

/** Qué día es: "Viernes 25/12". */
export function queDiaEs(ahora: Date = new Date()): string {
  return enMayuscula(dia(ahora.toISOString()));
}

/** Hoy a las nueve de la noche, como lo pide un campo de fecha y hora. Pasadas las 21, mañana. */
export function proximaNoche(ahora: Date = new Date()): string {
  const { numero, mes, anio } = partes(new Date(ahora.getTime() + 3 * 3600000));
  return `${anio}-${dos(mes)}-${dos(numero)}T21:00`;
}

/** Lo que se escribió en un campo de fecha y hora, que es hora de Argentina, como lo guarda la base. */
export function desdeCampo(valor: string): string | null {
  // Argentina no cambia la hora en verano: siempre son tres horas menos que UTC.
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? `${valor}:00-03:00` : null;
}
