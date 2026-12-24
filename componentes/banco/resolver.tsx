"use client";

import { useState } from "react";
import { entregar, rechazar } from "@/acciones/banco";
import { useTextos } from "@/lib/idioma/cliente";
import type { Pedido } from "@/lib/tipos";
import { Pie, useAccion } from "../accion";
import { ConFallas, Entrada, Opciones, useFormulario } from "../campos";
import { Casilla, NombreDeItem, Tarjeta } from "../muestras";
import { Ventana } from "../ventana";

/** Entregar otra cantidad, o rechazar y decir por qué. */
export function OtraOpcion({ pedido }: { pedido: Pedido }) {
  const { t, items: idioma } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [accion, setAccion] = useState("ENTREGAR");
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(accion === "ENTREGAR" ? ["cantidad"] : []);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton chico" onClick={() => { setAccion("ENTREGAR"); setAbierta(true); }}>{t("Otra opción")}</button>
      {abierta && (
        <Ventana titulo="Resolver el pedido" ancho={600} alCerrar={cerrar} pie={<Pie boton="Guardar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(evento) => {
            const datos = formulario.leer(evento);
            if (datos) {
              hacer(() => (accion === "ENTREGAR" ? entregar(pedido.id, Number(datos.cantidad), "Pedido resuelto.") : rechazar(pedido.id, datos.motivo)), cerrar);
            }
          }}>
          <ul className="lista">
            <Tarjeta icono={<Casilla item={pedido} idioma={idioma} cantidad={pedido.cantidad} />}>
              <h3>{t(`${pedido.miembro} pide ${pedido.cantidad}`)}</h3>
              <p><NombreDeItem item={pedido} idioma={idioma} /></p>
              <p>{t(`Hay ${pedido.en_stock} en el banco`)}</p>
            </Tarjeta>
          </ul>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Opciones nombre="accion" etiqueta="Qué hacés" elegida="ENTREGAR" alElegir={setAccion}
                opciones={[{ valor: "ENTREGAR", texto: "Entregar", icono: "ENTREGAR" }, { valor: "RECHAZAR", texto: "Rechazar", icono: "RECHAZAR" }]} />
              {accion === "ENTREGAR"
                ? <Entrada nombre="cantidad" etiqueta="Cuántos entregás" type="number" inputMode="numeric" min={1} max={pedido.cantidad} defaultValue={Math.min(pedido.cantidad, pedido.en_stock)} />
                : <Entrada nombre="motivo" etiqueta="Motivo" maxLength={400} ayuda="Lo ve quien hizo el pedido." />}
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}
