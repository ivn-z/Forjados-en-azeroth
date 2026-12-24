import type { Metadata } from "next";
import { entregar } from "@/acciones/banco";
import { BotonAccion } from "@/componentes/accion";
import { OtraOpcion } from "@/componentes/banco/resolver";
import { Casilla, NombreDeItem, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { diaMes } from "@/lib/fechas";
import { idiomas, traductor } from "@/lib/idioma/servidor";
import { exigir } from "@/lib/sesion";
import type { Pedido } from "@/lib/tipos";

export const metadata: Metadata = { title: "Pedidos por resolver" };

export default async function Pagina() {
  await exigir("BANCO");
  const [pedidos, t, { items: idioma }] = await Promise.all([leer<Pedido[]>("pagina_pedidos", { p_todos: true }), traductor(), idiomas()]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco/resolver" />
        <Panel titulo={t("Pedidos por resolver")}>
          {pedidos.length === 0 ? <p className="vacio">{t("No hay pedidos esperando.")}</p> : (
            <ul className="lista">
              {pedidos.map((pedido) => (
                <Tarjeta key={pedido.id} icono={<Casilla item={pedido} idioma={idioma} cantidad={pedido.cantidad} />} botones={
                  <>
                    <OtraOpcion pedido={pedido} />
                    {pedido.en_stock >= pedido.cantidad && <BotonAccion clase="chico caliente" accion={entregar.bind(null, pedido.id, pedido.cantidad, undefined)}>Entregar</BotonAccion>}
                  </>
                }>
                  <h3>{t(`${pedido.miembro} pide ${pedido.cantidad}`)}</h3>
                  <p><NombreDeItem item={pedido} idioma={idioma} /></p>
                  <p>{t(`Hay ${pedido.en_stock} en el banco. Lo pidió el ${diaMes(pedido.pedido_el)}`)}</p>
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
