"use client";

import { useEffect } from "react";
import { verRespuesta } from "@/acciones/banco";

/** Entrar a Mis pedidos ya es ver las respuestas: en el inicio no se le vuelven a mostrar. */
export function RespuestasVistas() {
  useEffect(() => {
    // Si no se pudo anotar no pasa nada: se le muestran de nuevo.
    verRespuesta().catch(() => undefined);
  }, []);
  return null;
}
