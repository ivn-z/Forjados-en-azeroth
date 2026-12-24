"use client";

import { useEffect, useRef, type CSSProperties, type FormEvent, type ReactNode } from "react";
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

/** Una ventana sobre la página. Existe mientras está abierta, así cada vez arranca de cero. */
export function Ventana({ titulo, ancho = 620, consulta, desplegada, alCerrar, alMandar, pie, children }: Datos) {
  const { t } = useTextos();
  const caja = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const ventana = caja.current!;
    if (!ventana.open) {
      ventana.showModal();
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

  return (
    <dialog ref={caja} className={`ventana ${consulta ? "consulta" : ""} ${desplegada ? "desplegada" : ""}`} style={{ "--ancho": `${ancho}px` } as CSSProperties}
      aria-label={titulo && t(titulo)} onCancel={(evento) => { evento.preventDefault(); alCerrar(); }}>
      {alMandar ? <form noValidate onSubmit={(evento) => { evento.preventDefault(); alMandar(evento); }}>{contenido}</form> : contenido}
    </dialog>
  );
}
