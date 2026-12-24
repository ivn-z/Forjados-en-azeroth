"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { createPortal } from "react-dom";
import { Lista } from "../campos";

/** De quién es el historial que se está mirando. */
export function ElegirMiembro({ miembros, elegido }: { miembros: { id: number; nombre: string }[]; elegido: number }) {
  const enrutador = useRouter();
  const [yendo, empezar] = useTransition();
  const [actual, ponerYa] = useOptimistic(elegido);
  return (
    <div className="elegir">
      <Lista nombre="de" etiqueta="De quién" nombres opciones={miembros.map(({ id, nombre }) => [id, nombre])} value={actual}
        onChange={(evento) => {
          const id = Number(evento.target.value);
          empezar(() => {
            ponerYa(id);
            enrutador.push(`/historial?de=${id}`, { scroll: false });
          });
        }} />
      {yendo && createPortal(<div className="yendo" aria-hidden="true" />, document.body)}
    </div>
  );
}
