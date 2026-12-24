"use client";

import { useEffect } from "react";

/** Chispas al apretar un botón caliente. */
export function Chispas() {
  useEffect(() => {
    function saltar(evento: PointerEvent) {
      const blanco = evento.target as Element | null;
      if (!evento.isPrimary || !blanco?.closest?.(".boton.caliente:not(:disabled)") || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      const chispas = Array.from({ length: 11 }, () => {
        const chispa = document.createElement("i");
        const angulo = Math.random() * Math.PI - Math.PI;
        const fuerza = 34 + Math.random() * 62;
        chispa.className = "chispa";
        chispa.style.cssText = `left:${evento.clientX}px;top:${evento.clientY}px;--dx:${Math.cos(angulo) * fuerza}px;--dy:${Math.sin(angulo) * fuerza + 26}px`;
        return chispa;
      });
      // Si el botón está en una ventana, van adentro: lo de afuera queda tapado.
      (blanco.closest("dialog") ?? document.body).append(...chispas);
      setTimeout(() => chispas.forEach((chispa) => chispa.remove()), 600);
    }
    document.addEventListener("pointerdown", saltar);
    return () => document.removeEventListener("pointerdown", saltar);
  }, []);
  return null;
}
