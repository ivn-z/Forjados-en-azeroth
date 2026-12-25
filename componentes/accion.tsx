"use client";

import { useTransition, type ReactNode } from "react";
import type { Resultado } from "@/lib/base";
import { useTextos } from "@/lib/idioma/cliente";
import { SIN_CONEXION, useAvisos } from "./avisos";

type Accion<T> = () => Promise<Resultado<T>>;

/** Hace algo en el servidor, muestra cómo salió y dice si todavía está en eso. */
export function useAccion() {
  const avisos = useAvisos();
  const [yendo, empezar] = useTransition();

  function hacer<T>(accion: Accion<T>, alTerminar?: (datos: T) => void, alFallar?: (error: string) => void) {
    empezar(async () => {
      let resultado: Resultado<T>;
      try {
        resultado = await accion();
      } catch (error) {
        // Ir a otra página también pasa por acá: eso lo resuelve Next.
        if (typeof (error as { digest?: string })?.digest === "string" && (error as { digest: string }).digest.startsWith("NEXT_")) {
          throw error;
        }
        resultado = { bien: false, error: SIN_CONEXION };
      }
      if (!resultado.bien) {
        avisos.falla(resultado.error);
        alFallar?.(resultado.error);
        return;
      }
      if (resultado.mensaje) {
        avisos.listo(resultado.mensaje);
      }
      // Después de esperar hay que volver a decir que es parte de lo mismo: así cambia todo junto con la página nueva.
      empezar(() => alTerminar?.(resultado.datos));
    });
  }

  return [hacer, yendo] as const;
}

interface DatosDeBoton<T> {
  accion: Accion<T>;
  children: string;
  /** Lo que se pregunta antes, y qué dice el botón que lo confirma. */
  pregunta?: [string, string];
  clase?: string;
  /** Con un ícono, el botón es solo eso, y el texto queda como su nombre. */
  icono?: ReactNode;
  alTerminar?: (datos: T) => void;
}

/** Un botón que hace algo en el servidor, con su pregunta si hace falta. */
export function BotonAccion<T>({ accion, children, pregunta, clase = "", icono, alTerminar }: DatosDeBoton<T>) {
  const { t } = useTextos();
  const avisos = useAvisos();
  const [hacer, yendo] = useAccion();

  async function apretar() {
    if (!pregunta || await avisos.preguntar(pregunta[0], pregunta[1], clase.includes("peligro"))) {
      hacer(accion, alTerminar);
    }
  }

  if (icono) {
    return <button type="button" className={clase} title={t(children)} aria-label={t(children)} disabled={yendo} onClick={apretar}>{icono}</button>;
  }
  return <button type="button" className={`boton ${clase}`} disabled={yendo} onClick={apretar}>{t(children)}</button>;
}

/** El pie de una ventana: volver sin hacer nada, o confirmar. */
export function Pie({ boton, yendo, alCerrar, children }: { boton: string; yendo: boolean; alCerrar: () => void; children?: ReactNode }) {
  const { t } = useTextos();
  return (
    <>
      <button type="button" className="boton" onClick={alCerrar}>{t("Cancelar")}</button>
      {children}
      <button type="submit" className="boton caliente" disabled={yendo}>{t(boton)}</button>
    </>
  );
}
