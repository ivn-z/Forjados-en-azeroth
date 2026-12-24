"use client";

import { useState, useTransition } from "react";
import type { Resultado } from "@/lib/base";
import { SIN_CONEXION } from "../avisos";

/** Manda un formulario de ingreso. Si sale bien, el servidor lleva a otra página; si no, queda dicho arriba. */
export function useMandar() {
  const [falla, setFalla] = useState<string | null>(null);
  const [yendo, empezar] = useTransition();
  function mandar<T>(accion: () => Promise<Resultado<T>>, alTerminar?: (datos: T) => void) {
    setFalla(null);
    empezar(async () => {
      const resultado = await accion().catch((error) => {
        if (typeof error?.digest === "string" && error.digest.startsWith("NEXT_")) {
          throw error;
        }
        return { bien: false, error: SIN_CONEXION } as Resultado<T>;
      });
      // Al irse a otra página no hay resultado.
      if (resultado && !resultado.bien) {
        setFalla(resultado.error);
      } else if (resultado) {
        alTerminar?.(resultado.datos);
      }
    });
  }
  return { falla, setFalla, yendo, mandar };
}
