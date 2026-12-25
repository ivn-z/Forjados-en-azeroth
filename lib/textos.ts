import { diaMes } from "./fechas.ts";
import type { Calidad, Cuenta, EstadoAsistencia, RaidAbierta, Rango, Respuesta, Rol, TipoItem } from "./tipos.ts";

export const roles: Record<Rol, string> = { TANQUE: "tanque", HEALER: "healer", DPS: "DPS" };
export const rangos: Record<Rango, string> = { GM: "GM", OFFICER: "Officer", RAIDER: "Raider", PRUEBA: "A prueba", SOCIAL: "Social" };
export const tipos: [TipoItem, string][] = [["CONSUMIBLES", "Consumibles"], ["MATERIALES", "Materiales"], ["EQUIPO", "Equipo"], ["OTROS", "Otros"]];
export const calidades: Calidad[] = ["POBRE", "COMUN", "POCO_COMUN", "RARO", "EPICO", "LEGENDARIO"];

export const opcionesDeRol: [Rol, string][] = [["TANQUE", "Tanque"], ["HEALER", "Healer"], ["DPS", "DPS"]];
export const opcionesDeRespuesta: [Respuesta, string][] = [["VOY", "Voy"], ["TARDE", "Llego tarde"], ["DUDA", "No sé todavía"], ["NO", "No voy"]];
export const opcionesDeAsistencia: [EstadoAsistencia, string][] = [["PRESENTE", "Vino"], ["TARDE", "Tarde"], ["BANCA", "Banca"], ["AUSENTE", "Faltó"]];
/** El rango de GM lo da solo el GM, desde Cuentas y permisos. */
export const rangosDeIngreso: [Rango, string][] = [["PRUEBA", "A prueba"], ["RAIDER", "Raider"], ["SOCIAL", "Social"]];

export const clases: [string, string][] = [
  ["BRUJO", "Brujo"], ["CAZADOR", "Cazador"], ["CHAMAN", "Chamán"], ["DRUIDA", "Druida"], ["GUERRERO", "Guerrero"],
  ["MAGO", "Mago"], ["PALADIN", "Paladín"], ["PICARO", "Pícaro"], ["SACERDOTE", "Sacerdote"],
];
export const nombreDeClase = (codigo: string) => clases.find(([suyo]) => suyo === codigo)?.[1] ?? codigo;

/** Lo que respondió para una raid. */
export function respuestaDada({ respuesta, personaje }: Pick<RaidAbierta, "respuesta" | "personaje">): string {
  switch (respuesta) {
    case "VOY": return `Vas con ${personaje}`;
    case "TARDE": return `Llegás tarde con ${personaje}`;
    case "DUDA": return "No sabés si vas";
    case "NO": return "Esta vez no vas";
    default: return "Todavía no respondiste";
  }
}

/** En qué grupo quedó, si ya se sabe. */
export function lugarDado({ publicado, lugar }: Pick<RaidAbierta, "publicado" | "lugar">): string {
  return !publicado ? "Los grupos todavía no se publicaron." : lugar ? `Estás en el ${lugar}.` : "No tenés lugar en los grupos publicados.";
}

/** "2 de 3 jefes", o "Sin cargar". */
export function jefes(muertos: number | null, total: number): string {
  return muertos === null ? "Sin cargar" : `${muertos} de ${total} ${total === 1 ? "jefe" : "jefes"}`;
}

/** Como lo va a guardar la base: cada palabra con mayúscula. */
export function nombrePropio(texto: string): string {
  return texto.trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|[^\p{L}\p{N}])\p{L}/gu, (letra) => letra.toUpperCase());
}

/** Si puede entrar a la app y cómo. */
export function describirCuenta({ estado, usuario, codigo_hasta: hasta }: Cuenta): string {
  switch (estado) {
    case "SIN_CUENTA": return "Todavía no tiene cuenta";
    case "BLOQUEADA": return "Cuenta bloqueada";
    case "INVITADA": return `Todavía no entró. ${hasta ? `Su invitación vence el ${diaMes(hasta)}` : "Su invitación venció"}`;
    default: return `Entra como ${usuario}`;
  }
}
