"use server";

import { hacer, leer, type Resultado } from "@/lib/base";
import type { Renglon } from "@/lib/items";
import type { Calidad, Movimiento, TipoItem } from "@/lib/tipos";

export async function pedir(item: number, cantidad: number) {
  return hacer("banco_pedir", { p_item: item, p_cantidad: cantidad }, "Pedido hecho. Un officer del banco lo va a ver.");
}

export async function cancelarPedido(pedido: number) {
  return hacer("banco_cancelar", { p_pedido: pedido }, "Pedido cancelado.");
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
