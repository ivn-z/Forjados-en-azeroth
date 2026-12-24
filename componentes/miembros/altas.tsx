"use client";

import { useState } from "react";
import { aceptarIngreso, darDeBaja } from "@/acciones/miembros";
import { useTextos } from "@/lib/idioma/cliente";
import { rangosDeIngreso } from "@/lib/textos";
import { Pie, useAccion } from "../accion";
import { Lista, Parrafo } from "../campos";
import { Ventana } from "../ventana";

interface Persona {
  id: number;
  nombre: string;
}

export function Aceptar({ id, nombre }: Persona) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton chico caliente" onClick={() => setAbierta(true)}>{t("Aceptar")}</button>
      {abierta && (
        <Ventana titulo="Aceptar el ingreso" ancho={560} alCerrar={cerrar} pie={<Pie boton="Aceptar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(evento) => {
            const rango = String(new FormData(evento.currentTarget).get("rango"));
            hacer(() => aceptarIngreso(id, rango), cerrar);
          }}>
          <h3 className="pregunta">{nombre}</h3>
          <div className="campos"><Lista nombre="rango" etiqueta="Con qué rango entra" opciones={rangosDeIngreso} defaultValue="PRUEBA" /></div>
        </Ventana>
      )}
    </>
  );
}

export function DarDeBaja({ id, nombre }: Persona) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton chico" onClick={() => setAbierta(true)}>{t("Dar de baja")}</button>
      {abierta && (
        <Ventana titulo="Dar de baja" ancho={560} alCerrar={cerrar} pie={<Pie boton="Dar de baja" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(evento) => {
            const motivo = String(new FormData(evento.currentTarget).get("motivo"));
            hacer(() => darDeBaja(id, motivo), cerrar);
          }}>
          <h3 className="pregunta">{nombre}</h3>
          <div className="campos"><Parrafo nombre="motivo" etiqueta="Motivo" rows={3} maxLength={400} placeholder="Opcional" ayuda="Lo ven solo los officers con permiso de altas y bajas." /></div>
        </Ventana>
      )}
    </>
  );
}
