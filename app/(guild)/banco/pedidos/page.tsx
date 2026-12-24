import type { Metadata } from "next";
import { cancelarPedido } from "@/acciones/banco";
import { BotonAccion } from "@/componentes/accion";
import { Casilla, NombreDeItem, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { fecha } from "@/lib/fechas";
import { idiomas, traductor } from "@/lib/idioma/servidor";
import type { Pedido } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mis pedidos" };

function situacion({ estado, entregado, resuelto_por: quien }: Pedido): string {
  switch (estado) {
    case "PENDIENTE": return "Esperando respuesta";
    case "ENTREGADO": return `Entregado: ${entregado}. Te lo dio ${quien}`;
    case "RECHAZADO": return "Rechazado";
    default: return "Cancelado";
  }
}

export default async function Pagina() {
  const [pedidos, t, { items: idioma }] = await Promise.all([leer<Pedido[]>("pagina_pedidos"), traductor(), idiomas()]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco/pedidos" />
        <Panel titulo={t("Mis pedidos")}>
          {pedidos.length === 0 ? <p className="vacio">{t("Todavía no pediste nada. En «Qué hay» elegí un ítem y tocá «Pedir».")}</p> : (
            <ul className="lista">
              {pedidos.map((pedido) => (
                <Tarjeta key={pedido.id} icono={<Casilla item={pedido} idioma={idioma} cantidad={pedido.cantidad} />} extra={<small className="suave">{fecha(pedido.pedido_el)}</small>}
                  botones={pedido.estado === "PENDIENTE" &&
                    <BotonAccion clase="chico" accion={cancelarPedido.bind(null, pedido.id)} pregunta={["¿Cancelar este pedido al banco?", "Cancelar el pedido"]}>Cancelar</BotonAccion>}>
                  <h3><NombreDeItem item={pedido} idioma={idioma} /></h3>
                  <p>{t(situacion(pedido))}</p>
                  {pedido.motivo && <p>{pedido.motivo}</p>}
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
