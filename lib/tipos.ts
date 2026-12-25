/* Lo que devuelve cada función de la base (supabase/migrations, archivos de páginas). */

export type Permiso = "GRUPOS" | "BANCO" | "ASISTENCIA" | "MIEMBROS" | "NOTAS" | "CUENTAS";
export type Rol = "TANQUE" | "HEALER" | "DPS";
export type Rango = "GM" | "OFFICER" | "RAIDER" | "PRUEBA" | "SOCIAL";
export type Respuesta = "VOY" | "TARDE" | "DUDA" | "NO";
export type Calidad = "POBRE" | "COMUN" | "POCO_COMUN" | "RARO" | "EPICO" | "LEGENDARIO";
export type TipoItem = "CONSUMIBLES" | "MATERIALES" | "EQUIPO" | "OTROS";

export interface Sesion {
  usuario: string;
  cuenta: number;
  miembro: number;
  nombre: string;
  clase: string | null;
  gm: boolean;
  beta: boolean;
  previa: boolean;
  permisos: Permiso[];
}

export interface RaidAbierta {
  id: number;
  raid: string;
  escena: string;
  icono: string;
  inicio: string;
  publicado: boolean;
  enviado: boolean;
  por_enviar: boolean;
  se_vacio: boolean;
  anotados: number;
  lugares: number;
  respuesta: Respuesta | null;
  comentario: string | null;
  personaje_id: number | null;
  personaje: string | null;
  clase: string | null;
  rol: Rol | null;
  lugar: string | null;
  reservas: number;
  softres: string | null;
}

export interface Persona {
  id: number;
  nombre: string;
  rol: Rol;
  clase: string;
  grupo: number | null;
  posicion: number | null;
  respuesta: Respuesta | null;
  comentario: string | null;
  soy_yo: boolean;
}

export interface DatosTablero {
  grupos: string[];
  gente: Persona[];
}

export interface Personaje {
  id: number;
  nombre: string;
  apellido: string | null;
  clase: string;
  clase_codigo: string;
  rol: Rol;
  principal: boolean;
  raids: number;
}

export interface PaginaRaid {
  raids: RaidAbierta[];
  elegida: number | null;
  avisos: { id: number; texto: string; raid: string; inicio: string }[];
  tablero: DatosTablero | null;
  /** Null si para esa raid no se definió cuántos van de cada rol. */
  cupos: Record<Rol, number | null>;
  anotados: { id: number; nombre: string; rol: Rol; clase: string; tarde: boolean }[];
  personajes: Personaje[];
  opciones: { id: number; nombre: string; lugares: number }[] | null;
}

export interface PaginaGrupos {
  raids: RaidAbierta[];
  elegida: number | null;
  tablero: DatosTablero | null;
  /** El grupo de antes y el de ahora: "grupo 3" o "core A, grupo 3". */
  cambios: { id: number; nombre: string; antes: string | null; ahora: string | null }[] | null;
  faltan: { id: number; nombre: string; clase: string; respuesta: "DUDA" | "NO" | "SIN"; comentario: string | null }[];
  discord: boolean;
}

export interface Reserva {
  id: number;
  nombre: string;
  inicio: string;
  icono: string;
  softres: string | null;
}

export type EstadoAsistencia = "PRESENTE" | "TARDE" | "BANCA" | "AUSENTE";

export interface PaginaAsistencia {
  elegida: number | null;
  raids: { id: number; raid: string; escena: string; icono: string; inicio: string; cerrada: boolean }[];
  planilla: { id: number; nombre: string; clase: string; grupo: number | null; se_anoto: boolean; estado: EstadoAsistencia | null }[];
  loot: LootCargado[];
  resultados: { core: number; nombre: string; jefes_muertos: number | null; jefes: number; log: string | null }[];
}

/** Un ítem para mostrar: el nombre en los dos idiomas, su número en el juego, su calidad y su ícono. */
export interface Item {
  item: string;
  item_en: string | null;
  id_juego: number | null;
  calidad: Calidad;
  icono: string | null;
}

export interface LootCargado extends Item {
  id: number;
  jefe: string | null;
  nombre: string;
  clase: string;
}

export interface ItemDelBanco {
  id: number;
  nombre: string;
  nombre_en: string | null;
  id_juego: number | null;
  calidad: Calidad;
  tipo: TipoItem;
  icono: string | null;
  cantidad: number;
}

/** Una pestaña del banco del juego: cuándo se leyó y cuánto tenía de cada ítem, por su id. Sin leer, no hay fecha. */
export interface Pestania {
  numero: number;
  nombre: string | null;
  leida_el: string | null;
  personaje: string | null;
  items: Record<string, number>;
}

/** Qué cambia en el banco de la web si se importa una captura del juego. */
export interface Revision {
  hermandad: string;
  nuestra: boolean;
  /** Ya se leyeron todas las pestañas alguna vez. */
  completa: boolean;
  /** Identifica lo que se está mostrando: al importar, la base controla que siga igual. */
  vista: string;
  pestanias: { numero: number; nombre: string | null; leida_el: string | null; personaje: string; antes: string | null; nueva: boolean }[];
  cambios: CambioLeido[];
  /** Entregas y depósitos anotados en la web después de que se leyó. */
  movidos: number;
}

export interface CambioLeido extends Omit<ItemDelBanco, "id"> {
  /** Null si no está en el catálogo. */
  id: number | null;
  habia: number;
  /** Baja, pero lo que falta puede estar en una pestaña que nadie leyó. */
  dudoso: boolean;
}

export interface Pedido extends Item {
  id: number;
  miembro: string;
  cantidad: number;
  entregado: number | null;
  estado: "PENDIENTE" | "ENTREGADO" | "RECHAZADO" | "CANCELADO";
  motivo: string | null;
  pedido_el: string;
  resuelto_el: string | null;
  resuelto_por: string | null;
  en_stock: number;
}

export interface Movimiento extends Item {
  id: number;
  fecha: string;
  miembro: string;
  tipo: "DEPOSITO" | "RETIRO" | "AJUSTE";
  cantidad: number;
  quedan: number;
}

/** Un ítem del buscador o de la planilla. Los que no están en el catálogo no tienen id. */
export interface ItemHallado {
  id: number | null;
  id_juego: number | null;
  nombre: string;
  nombre_en: string | null;
  calidad: Calidad;
  tipo: TipoItem;
  icono: string | null;
  hay: number;
}

export interface Miembro {
  id: number;
  nombre: string;
  clase: string;
  rol: Rol;
  rango: Rango;
  otros: string | null;
  asistencia: number | null;
}

export interface Alta {
  id: number;
  situacion: "NUEVO" | "ACTIVO" | "INACTIVO";
  nombre: string;
  clase: string;
  rol: Rol;
  rango: Rango;
  otros: string | null;
  alta: string | null;
  baja: string | null;
  motivo: string | null;
  mensaje: string | null;
  discord: string | null;
  ya_entro: boolean;
}

export interface Nota {
  id: number;
  texto: string;
  fecha: string;
  autor: string;
}

export interface LootGanado extends Item {
  id: number;
  nombre: string;
  clase: string;
  raid: string;
  jefe: string | null;
  inicio: string;
}

export interface PaginaHistorial {
  miembro: number;
  miembros: { id: number; nombre: string }[];
  asistencia: { raids: number; asistidas: number; porcentaje: number } | null;
  loot: LootGanado[];
  raids: { id: number; raid: string; icono: string; inicio: string; estado: EstadoAsistencia; nombre: string | null; clase: string | null; jefes_muertos: number | null; jefes: number; log: string | null }[];
}

export interface Guia {
  id: number;
  seccion: string;
  nombre: string;
  url: string;
  /** En segundos. El mapa de la raid no es un video: no tiene. */
  duracion: number | null;
  icono: string;
}

export interface Cuenta {
  miembro: number;
  cuenta: number | null;
  nombre: string;
  clase: string;
  rango: Rango;
  rango_previo: Rango | null;
  usuario: string | null;
  estado: "SIN_CUENTA" | "BLOQUEADA" | "INVITADA" | "ACTIVA";
  codigo_hasta: string | null;
  ultimo_ingreso: string | null;
  permisos: string | null;
  soy_yo: boolean;
}

export interface PaginaCuentas {
  beta: boolean;
  cuentas: Cuenta[];
  permisos: { cuenta: number; codigo: Permiso; nombre: string; descripcion: string; tiene: boolean }[] | null;
  discord: string | null;
}

export interface CodigoAbierto {
  nombre: string;
  usuario: string;
  primera: boolean;
  personajes: { id: number; nombre: string; clase: string; rol: Rol; usuario: string }[];
}

export interface Codigo {
  codigo: string;
  vence_el: string;
}

/** Una raid abierta, con si la persona avisó que ya hizo sus reservas. */
export interface RaidPropia extends RaidAbierta {
  reservo: boolean;
}

type EnRaid = Pick<RaidAbierta, "id" | "raid" | "icono" | "inicio">;

/** Algo que hizo quien mira, con lo que hace falta para volver ahí. */
export type Reciente = { cuando: string } & (
  | EnRaid & { tipo: "RESPUESTA"; respuesta: Respuesta }
  | EnRaid & { tipo: "FUISTE"; loot: number }
  | EnRaid & { tipo: "RESERVAS" | "ABRISTE" | "GRUPOS" | "ASISTENCIA" }
  | Item & { tipo: "PEDIDO"; id: number; cantidad: number; entregado: number | null; estado: Pedido["estado"] }
  | Item & { tipo: "RESOLVISTE"; id: number; miembro: string; entregado: number | null; estado: Pedido["estado"] }
  | { tipo: "PERSONAJE"; id: number; nombre: string; clase: string }
  | { tipo: "BANCO"; cuantos: number }
  | { tipo: "GENTE"; nombre: string; accion: "ALTA" | "BAJA" | "REINGRESO" }
);

export interface PaginaInicio {
  /** De quien es social no se espera que vaya a las raids. */
  social: boolean;
  raids: RaidPropia[];
  avisos: PaginaRaid["avisos"];
  personajes: Personaje[];
  /** Los que hizo al banco y todavía esperan respuesta. */
  pedidos: number;
  asistencia: number | null;
  recientes: Reciente[];
  guias: Pick<Guia, "id" | "nombre" | "seccion" | "icono">[];
  /** Lo que la guild espera de quien mira. Cada parte viene solo si tiene el permiso. */
  guild: {
    pedidos?: { cuantos: number; primeros: (Item & { id: number; miembro: string; cantidad: number })[] };
    grupos?: { id: number; raid: string; inicio: string; sin_ubicar: number; por_enviar: boolean }[];
    asistencia?: { id: number; raid: string; inicio: string }[];
    ingresos?: string[];
  };
}
