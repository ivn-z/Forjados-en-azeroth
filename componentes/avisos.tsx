"use client";

import { usePathname } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AVISO } from "@/lib/galletas";
import { useTextos } from "@/lib/idioma/cliente";
import { Ventana } from "./ventana";

interface Aviso {
  texto: string;
  falla: boolean;
  vez: number;
}

interface Pregunta {
  texto: string;
  boton: string;
  peligro?: boolean;
  responder: (acepta: boolean) => void;
}

interface Avisar {
  listo: (texto: string) => void;
  falla: (texto: string) => void;
  /** Pregunta antes de hacer algo que no conviene hacer sin querer. */
  preguntar: (texto: string, boton: string, peligro?: boolean) => Promise<boolean>;
}

const Contexto = createContext<Avisar | null>(null);

export function useAvisos(): Avisar {
  return use(Contexto)!;
}

/** Muestra lo que se acaba de hacer, por encima de todo, y las preguntas de confirmación. */
export function ConAvisos({ children }: { children: ReactNode }) {
  const { t } = useTextos();
  const ruta = usePathname();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  const mostrar = useCallback((texto: string, falla: boolean) => setAviso((antes) => ({ texto, falla, vez: (antes?.vez ?? 0) + 1 })), []);
  const avisar = useMemo<Avisar>(() => ({
    listo: (texto) => mostrar(texto, false),
    falla: (texto) => mostrar(texto, true),
    preguntar: (texto, boton, peligro) => new Promise((responder) => setPregunta({ texto, boton, peligro, responder })),
  }), [mostrar]);

  /* Una página puede dejarle un mensaje a la que sigue. */
  useEffect(() => {
    const espera = setTimeout(() => {
      const dejado = document.cookie.split("; ").find((una) => una.startsWith(`${AVISO}=`));
      if (dejado) {
        document.cookie = `${AVISO}=; path=/; max-age=0`;
        mostrar(decodeURIComponent(dejado.slice(AVISO.length + 1)), false);
      }
    });
    return () => clearTimeout(espera);
  }, [ruta, mostrar]);

  /* Va en la capa de arriba, la misma de las ventanas: al volver a mostrarla queda sobre la última que se abrió. */
  useEffect(() => {
    const lugar = caja.current;
    if (!aviso || !lugar?.showPopover) {
      return;
    }
    lugar.hidePopover();
    lugar.showPopover();
    const plazo = aviso.falla ? undefined : setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(plazo);
  }, [aviso]);

  function responder(acepta: boolean) {
    pregunta?.responder(acepta);
    setPregunta(null);
  }

  return (
    <Contexto value={avisar}>
      {children}
      {pregunta && (
        <Ventana consulta ancho={440} alCerrar={() => responder(false)} pie={
          <>
            <button type="button" className="boton" onClick={() => responder(false)}>{t("Volver")}</button>
            <button type="button" className={`boton ${pregunta.peligro ? "peligro" : "caliente"}`} onClick={() => responder(true)}>{t(pregunta.boton)}</button>
          </>
        }>
          <p>{t(pregunta.texto)}</p>
        </Ventana>
      )}
      <div ref={caja} popover="manual" className="avisos" role={aviso?.falla ? "alert" : "status"}>
        {aviso && (
          <div key={aviso.vez} className={`aviso ${aviso.falla ? "es-falla" : ""}`}>
            <span>{t(aviso.texto)}</span>
            <button type="button" className="cerrar" aria-label={t("Cerrar")} onClick={() => setAviso(null)} />
          </div>
        )}
      </div>
    </Contexto>
  );
}

/** Lo que falló sin llegar a la base: la conexión se cortó o la página quedó vieja. */
export const SIN_CONEXION = "No se pudo completar. Revisá tu conexión y probá de nuevo.";
