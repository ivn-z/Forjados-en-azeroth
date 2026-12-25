"use server";

import { consultar, hacer, leer, type Resultado } from "@/lib/base";
import type { Captura } from "@/lib/captura";
import type { Renglon } from "@/lib/items";
import type { Calidad, Movimiento, Revision, TipoItem } from "@/lib/tipos";

export async function pedir(item: number, cantidad: number) {
  return hacer("banco_pedir", { p_item: item, p_cantidad: cantidad }, "Pedido hecho. Un officer del banco lo va a ver.");
}

export async function cancelarPedido(pedido: number) {
  return hacer("banco_cancelar", { p_pedido: pedido }, "Pedido cancelado.");
}

/** Ya vio la respuesta de ese pedido o, sin decir cuál, la de todos los suyos. */
export async function verRespuesta(pedido: number | null = null) {
  return hacer("pedidos_vistos", { p_pedido: pedido });
}

export async function entregar(pedido: number, cantidad: number, mensaje = "Entregado. Quedó en el registro del banco.") {
  return hacer("banco_entregar", { p_pedido: pedido, p_cantidad: cantidad }, mensaje);
}

export async function rechazar(pedido: number, motivo: string) {
  return hacer("banco_rechazar", { p_pedido: pedido, p_motivo: motivo.trim() || null }, "Pedido resuelto.");
}

export async function leerMovimientos(buscar: string, antes: number | null): Promise<Movimiento[]> {
  return leer<Movimiento[]>("pagina_movimientos", { p_buscar: buscar || null, p_antes: antes });
}

/** Una cantidad que cambió en la planilla. habia es lo que se veía al editarla: si ya no es eso, la base avisa. */
export interface Cambio {
  gldite: number | null;
  idJuego: number | null;
  nombre: string;
  ingles: string | null;
  calidad: Calidad;
  tipo: TipoItem;
  icono: string | null;
  habia: number;
  cantidad: number;
}

export async function actualizarBanco(cambios: Cambio[], miembro: number | null): Promise<Resultado<number>> {
  return hacer<number>("banco_actualizar", { p_cambios: cambios, p_miembro: miembro }, "Banco actualizado.");
}

export interface Reconocido {
  nombre: string;
  cantidad: number;
  id: number | null;
  id_juego: number | null;
  item: string | null;
  item_en: string | null;
  calidad: Calidad | null;
  tipo: TipoItem | null;
  icono: string | null;
  hay: number | null;
}

export async function reconocerItems(renglones: Renglon[]): Promise<Reconocido[]> {
  return leer<Reconocido[]>("items_reconocer", { p_lista: renglones });
}

export async function revisarCaptura(captura: Captura): Promise<Resultado<Revision>> {
  return consultar<Revision>("banco_captura_revisar", { p_captura: captura });
}

/** Los ítems de la captura que no estaban en el catálogo, como los da Wowhead. */
export type ItemNuevo = Pick<Cambio, "nombre" | "ingles" | "calidad" | "tipo" | "icono"> & { idJuego: number };

/** Lo que se revisó y se acepta. dejar: los ítems que quedan con la cantidad que tenían. */
export async function importarCaptura(captura: Captura, vista: string, nuevos: ItemNuevo[], dejar: number[], otraGuild: boolean): Promise<Resultado<number>> {
  return hacer<number>("banco_captura_importar", { p_captura: captura, p_vista: vista, p_nuevos: nuevos, p_dejar: dejar, p_otra_guild: otraGuild },
    (cuantos) => (cuantos === 0 ? "Listo: el banco ya estaba igual al del juego." : cuantos === 1 ? "Listo: cambió 1 ítem." : `Listo: cambiaron ${cuantos} ítems.`));
}
