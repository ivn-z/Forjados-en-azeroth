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
  /** Cuántos cores tienen una lista de SoftReserve que exista, y el link de una. */
  reservas: number;
  softres: string | null;
  /** Ya hizo sus SR: está en la lista, o lo avisó. */
  reservo: boolean;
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
  /** No puso ninguno, y en la beta le quedó Forever. */
  apellido_provisorio: boolean;
  falta_apellido: boolean;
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
  /** Con lo que reservó cada uno. Null si no está en la lista; sin ítems si no se pueden ver. */
  anotados: { id: number; nombre: string; rol: Rol; clase: string; tarde: boolean; sr: Reservado[] | null }[];
  reservas: Reserva[];
  /** Lo último que se leyó de softres.it para esta raid. */
  sr: {
    /** Cambia cuando cambia algo de lo leído. */
    lectura: string | null;
    /** Todas las listas se pudieron leer: quien no está, no reservó. */
    leidas: boolean;
    mios: Reservado[] | null;
    /** Los nombres que están en la lista y no van a la raid. Solo para quien la arma. */
    sin_anotarse: string[] | null;
  };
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

/** La lista de SoftReserve de un core. */
export interface Reserva {
  id: number;
  nombre: string;
  softres: string | null;
  /** softres.it contestó que ese link no es de ninguna lista. */
  no_existe: boolean;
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

/** Un ítem reservado en softres.it, y cuántas veces. */
export type Reservado = Item & { cantidad: number };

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
  /** Cuándo vio la respuesta quien lo pidió. */
  visto_el: string | null;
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

/** Un pedido al banco de quien mira: espera, o ya le contestaron y todavía no lo vio. */
export type PedidoPropio = Item & Pick<Pedido, "id" | "cantidad" | "entregado" | "estado" | "motivo" | "resuelto_por">;

export interface PaginaInicio {
  /** De quien es social no se espera que vaya a las raids. */
  social: boolean;
  raids: RaidAbierta[];
  avisos: PaginaRaid["avisos"];
  personajes: Personaje[];
  /** Primero las respuestas que no vio y después los que esperan. */
  mios: PedidoPropio[];
  /** Lo que se leyó de softres.it para las raids que vienen, en una clave. */
  lectura: string | null;
  /** Lo que espera a alguien con un permiso. Cada parte viene solo si quien mira lo tiene. */
  guild: {
    pedidos?: { cuantos: number; primeros: (Item & { id: number; miembro: string; cantidad: number })[] };
    grupos?: { id: number; raid: string; inicio: string; sin_ubicar: number; por_enviar: boolean }[];
    asistencia?: { id: number; raid: string; inicio: string }[];
    ingresos?: string[];
  };
}
