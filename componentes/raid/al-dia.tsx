"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";
import { useAvisos } from "../avisos";

interface Datos {
  /** La raid que se mira. Vacío: todas las que vienen, y solo importa si le falta alguna. */
  evento?: number;
  /** La clave de lo que ya se está mostrando. */
  lectura: string | null;
  /** En cuántas raids le faltan los SR a quien mira. */
  faltan: number;
}

/**
 * Lo que se ve de softres.it es lo último que leyó la base. Al abrir la página y al volver a
 * ella se le pide que mire otra vez, y si algo cambió, la página se actualiza sola.
 */
export function AlDia({ evento, lectura, faltan }: Datos) {
  const router = useRouter();
  const avisos = useAvisos();
  const faltaban = useRef(0);

  /** Dice si había algo nuevo. */
  const mirar = useEffectEvent(async (ya: boolean) => {
    if (!evento && !faltan) {
      return false;
    }
    const respuesta = await fetch("/revisar-reservas", { method: "POST", body: JSON.stringify({ evento, ya }) }).catch(() => null);
    const leido = respuesta?.ok ? await respuesta.json().catch(() => null) : null;
    if (!leido || leido.lectura === lectura) {
      return false;
    }
    faltaban.current = faltan;
    router.refresh();
    return true;
  });

  const alCambiar = useEffectEvent(() => {
    if (faltan < faltaban.current) {
      avisos.listo("Vimos tus SR en la lista.");
    }
    faltaban.current = 0;
  });

  useEffect(() => alCambiar(), [lectura]);

  useEffect(() => {
    let fue = false; // abrió una lista desde acá: al volver, espera ver lo suyo
    let mirando = false;
    let otraVez: ReturnType<typeof setTimeout> | undefined;
    const abrir = ({ target }: MouseEvent) => {
      fue ||= target instanceof Element && target.closest('a[href^="https://softres.it/"]') !== null;
    };
    const volver = async () => {
      if (mirando || document.visibilityState !== "visible") {
        return;
      }
      mirando = true;
      const cambio = await mirar(fue);
      mirando = false;
      if (fue && !cambio) {
        // Puede que otro la haya hecho leer justo antes de que él guardara.
        clearTimeout(otraVez);
        otraVez = setTimeout(() => mirar(true), 7000);
      }
    };
    mirar(false);
    document.addEventListener("click", abrir, true);
    document.addEventListener("visibilitychange", volver);
    window.addEventListener("focus", volver);
    return () => {
      clearTimeout(otraVez);
      document.removeEventListener("click", abrir, true);
      document.removeEventListener("visibilitychange", volver);
      window.removeEventListener("focus", volver);
    };
  }, [evento]);

  return null;
}
