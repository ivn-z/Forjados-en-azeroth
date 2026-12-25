import { verRespuesta } from "@/acciones/banco";
import type { Idioma } from "@/lib/items";
import type { PedidoPropio } from "@/lib/tipos";
import { BotonAccion } from "../accion";
import { Enlace } from "../enlace";
import { Casilla, NombreDeItem } from "../muestras";

type Traducir = (texto: string) => string;

/** Cuántas entran en la hoja. Las demás están en Mis pedidos. */
const RENGLONES = 6;

/** Lo que le pidió al banco: las respuestas que todavía no vio y lo que espera. */
export function Solicitudes({ pedidos, idioma, t }: { pedidos: PedidoPropio[]; idioma: Idioma; t: Traducir }) {
  return (
    <li className="clavada solicitudes">
      <section className="hoja" aria-labelledby="solicitudes">
        <h2 id="solicitudes">{t("Solicitudes al Banco")}</h2>
        {pedidos.length === 0 ? <p>{t("No tenés nada esperando.")}</p> : (
          <ul className="encargos">
            {pedidos.slice(0, RENGLONES).map((pedido) => (
              <li key={pedido.id}>
                <Casilla item={pedido} idioma={idioma} cantidad={pedido.cantidad} />
                <div>
                  <b><NombreDeItem item={pedido} idioma={idioma} /></b>
                  {pedido.estado === "PENDIENTE" ? <p>{t("Esperando respuesta")}</p> : (
                    <>
                      <p><span className="cunio" data-estado={pedido.estado}>{t(pedido.estado === "ENTREGADO" ? "Entregado" : "Rechazado")}</span> <span>{t(pedido.estado === "ENTREGADO" ? `${pedido.resuelto_por} te dio ${pedido.entregado}` : `Lo respondió ${pedido.resuelto_por}`)}</span></p>
                      {pedido.motivo && <p>{pedido.motivo}</p>}
                      <BotonAccion clase="chico" accion={verRespuesta.bind(null, pedido.id)}>Entendido</BotonAccion>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="botones">
          {pedidos.length === 0 ? <Enlace className="boton" href="/banco">{t("Pedir algo al banco")}</Enlace> : <Enlace className="boton" href="/banco/pedidos">{t("Ver todos mis pedidos")}</Enlace>}
        </div>
      </section>
    </li>
  );
}
