"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { leerMovimientos } from "@/acciones/banco";
import { fecha } from "@/lib/fechas";
import { useTextos } from "@/lib/idioma/cliente";
import type { Movimiento } from "@/lib/tipos";
import { SIN_CONEXION, useAvisos } from "../avisos";
import { Entrada } from "../campos";
import { Casilla, NombreDeItem, Tarjeta } from "../muestras";

const POR_VEZ = 40;

function contar({ tipo, miembro, cantidad }: Movimiento): string {
  const cuantos = Math.abs(cantidad);
  switch (tipo) {
    case "DEPOSITO": return `${miembro} dejó ${cuantos}`;
    case "RETIRO": return `${miembro} retiró ${cuantos}`;
    default: return `Recuento: ${cuantos} ${cantidad < 0 ? "menos" : "más"}`;
  }
}

/** Quién dejó y quién sacó, de lo último para atrás. Se traen de a cuarenta. */
export function Movimientos({ primeros }: { primeros: Movimiento[] }) {
  const { t, items: idioma } = useTextos();
  const avisos = useAvisos();
  const [movimientos, setMovimientos] = useState(primeros);
  const [buscar, setBuscar] = useState("");
  const [hayMas, setHayMas] = useState(primeros.length === POR_VEZ);
  const [yendo, empezar] = useTransition();
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const vez = useRef(0);

  useEffect(() => () => clearTimeout(espera.current), []);

  function traer(texto: string, antes: Movimiento[]) {
    const esta = vez.current += 1;
    empezar(async () => {
      try {
        const nuevos = await leerMovimientos(texto, antes.at(-1)?.id ?? null);
        if (esta === vez.current) {
          setMovimientos([...antes, ...nuevos]);
          setHayMas(nuevos.length === POR_VEZ);
        }
      } catch {
        avisos.falla(SIN_CONEXION);
      }
    });
  }

  function escribir(texto: string) {
    setBuscar(texto);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => traer(texto, []), 350);
  }

  return (
    <>
      <div className="campos filtros">
        <Entrada nombre="buscar" etiqueta="Buscar" type="search" placeholder="Una persona o un ítem" value={buscar} onChange={(evento) => escribir(evento.target.value)} />
      </div>
      {movimientos.length === 0 ? <p className="vacio">{t(buscar ? "No hay movimientos con eso." : "Todavía no hay movimientos.")}</p> : (
        <ul className="lista">
          {movimientos.map((movimiento) => (
            <Tarjeta key={movimiento.id} icono={<Casilla item={movimiento} idioma={idioma} />} extra={<small className="suave">{fecha(movimiento.fecha)}</small>}>
              <h3>{t(contar(movimiento))}</h3>
              <p><NombreDeItem item={movimiento} idioma={idioma} /></p>
              <p>{t(`quedan ${movimiento.quedan}`)}</p>
            </Tarjeta>
          ))}
        </ul>
      )}
      {hayMas && <p className="ver-mas"><button type="button" className="boton" disabled={yendo} onClick={() => traer(buscar, movimientos)}>{t("Ver más")}</button></p>}
    </>
  );
}
