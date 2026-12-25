"use client";

import { useEffect, useRef, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTextos } from "@/lib/idioma/cliente";

interface Datos {
  titulo?: string;
  ancho?: number;
  /** Es una pregunta corta: no lleva título. */
  consulta?: boolean;
  /** Deja que algo se despliegue por afuera, como la lista del buscador. */
  desplegada?: boolean;
  alCerrar: () => void;
  alMandar?: (evento: FormEvent<HTMLFormElement>) => void;
  pie?: ReactNode;
  children: ReactNode;
}

/**
 * Una ventana sobre la página. Existe mientras está abierta, así cada vez arranca de cero. Se dibuja
 * afuera de la tarjeta que la abrió, para que no se le peguen sus estilos.
 */
export function Ventana({ titulo, ancho = 620, consulta, desplegada, alCerrar, alMandar, pie, children }: Datos) {
  const { t } = useTextos();
  const caja = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const ventana = caja.current!;
    if (!ventana.open) {
      ventana.showModal();
      // En la computadora se puede escribir apenas se abre. En el teléfono no: aparecería el teclado encima.
      if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
        ventana.querySelector<HTMLElement>(".ventana-cuerpo :is(textarea, input:not([type=radio], [type=checkbox], [type=file]))")?.focus({ preventScroll: true });
      }
    }
    return () => ventana.close();
  }, []);

  const contenido = (
    <>
      {titulo && (
        <header className="ventana-cabeza">
          <h2>{t(titulo)}</h2>
          <button type="button" className="cerrar" aria-label={t("Cerrar")} onClick={alCerrar} />
        </header>
      )}
      <div className="ventana-cuerpo">{children}</div>
      {pie && <footer className="ventana-pie">{pie}</footer>}
    </>
  );

  return createPortal(
    <dialog ref={caja} className={`ventana ${consulta ? "consulta" : ""} ${desplegada ? "desplegada" : ""}`} style={{ "--ancho": `${ancho}px` } as CSSProperties}
      aria-label={titulo && t(titulo)} onCancel={(evento) => { evento.preventDefault(); alCerrar(); }}>
      {alMandar ? <form noValidate onSubmit={(evento) => { evento.preventDefault(); alMandar(evento); }}>{contenido}</form> : contenido}
    </dialog>,
    document.body,
  );
}
