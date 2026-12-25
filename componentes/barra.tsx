"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { salir } from "@/acciones/ingreso";
import { useTextos } from "@/lib/idioma/cliente";
import { Enlace } from "./enlace";
import { useIdioma } from "./idioma";

/* Las secciones. En el teléfono no entran todas abajo: las guías van arriba y el historial está en Mi cuenta. */
const SECCIONES: { texto: string; ruta: string; clase: string; suyas?: string[] }[] = [
  { texto: "Inicio", ruta: "/", clase: "es-inicio" },
  { texto: "Raid", ruta: "/raid", clase: "es-raid" },
  { texto: "SoftReserve", ruta: "/softreserve", clase: "es-softreserve" },
  { texto: "Banco", ruta: "/banco", clase: "es-banco" },
  { texto: "Miembros", ruta: "/miembros", clase: "es-miembros" },
  { texto: "Historial", ruta: "/historial", clase: "es-historial" },
  { texto: "Guías", ruta: "/guias", clase: "es-guias" },
  { texto: "Mi cuenta", ruta: "/cuenta", clase: "es-yo", suyas: ["/historial"] },
];

/** La barra de arriba en la computadora y, en el teléfono, el menú de abajo con íconos. */
export function Barra({ nombre, clase }: { nombre: string; clase: string | null }) {
  const { t } = useTextos();
  const ruta = usePathname();
  useCuadros();
  const esta = (una: string) => ruta === una || ruta.startsWith(`${una}/`);
  return (
    <header className="barra">
      <Enlace className="barra-logo" href="/">Forjados en Azeroth</Enlace>
      <Enlace className="barra-guias" href="/guias" aria-current={esta("/guias") ? "page" : undefined}><i aria-hidden="true" />{t("Guías")}</Enlace>
      <nav className="menu" aria-label={t("Secciones")}>
        <ul>
          {SECCIONES.map(({ texto, ruta: suya, clase: propia, suyas = [] }) => {
            const actual = esta(suya) || suyas.some(esta);
            return (
              <li key={suya} className={`${propia} ${actual ? "es-actual" : ""}`} data-clase={propia === "es-yo" ? clase ?? undefined : undefined}>
                <Enlace href={suya} aria-current={actual ? "page" : undefined}><i aria-hidden="true" />{t(texto)}{actual && <span className="aqui" />}</Enlace>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="barra-mano">
        <MenuDeIdioma />
        <Desplegable texto={nombre}>
          <Enlace role="menuitem" href="/cuenta">{t("Mi cuenta")}</Enlace>
          <button role="menuitem" type="button" onClick={() => salir()}>{t("Salir")}</button>
        </Desplegable>
      </div>
    </header>
  );
}

/** Baja los cuadros de los otros lugares cuando la página ya está quieta, salvo que la persona ahorre datos. */
function useCuadros() {
  useEffect(() => {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) {
      return;
    }
    const espera = setTimeout(() => document.documentElement.classList.add("con-cuadros"), 1500);
    return () => clearTimeout(espera);
  }, []);
}

function MenuDeIdioma() {
  const { t, idioma, items } = useTextos();
  const elegir = useIdioma();
  return (
    <Desplegable texto={idioma === "en" ? "EN" : "ES"} etiqueta={t("Idioma")}>
      <button role="menuitemradio" type="button" aria-checked={idioma === "es"} onClick={() => elegir.pagina("es")}>{t("Página en español")}</button>
      <button role="menuitemradio" type="button" aria-checked={idioma === "en"} onClick={() => elegir.pagina("en")}>{t("Página en inglés")}</button>
      <hr />
      <button role="menuitemradio" type="button" aria-checked={items === "es"} onClick={() => elegir.items("es")}>{t("Ítems en español")}</button>
      <button role="menuitemradio" type="button" aria-checked={items === "en"} onClick={() => elegir.items("en")}>{t("Ítems en inglés")}</button>
    </Desplegable>
  );
}

/** Un botón que despliega un menú. Se cierra al elegir, al tocar afuera o con Escape. */
function Desplegable({ texto, etiqueta, children }: { texto: string; etiqueta?: string; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) {
      return;
    }
    const afuera = (evento: PointerEvent) => !caja.current?.contains(evento.target as Node) && setAbierto(false);
    document.addEventListener("pointerdown", afuera);
    caja.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus({ preventScroll: true });
    return () => document.removeEventListener("pointerdown", afuera);
  }, [abierto]);

  function moverse(evento: React.KeyboardEvent) {
    const lineas = [...caja.current!.querySelectorAll<HTMLElement>("[role^=menuitem]")];
    const paso = evento.key === "ArrowDown" ? 1 : evento.key === "ArrowUp" ? -1 : 0;
    if (evento.key === "Escape") {
      setAbierto(false);
      caja.current!.querySelector("button")!.focus();
    } else if (paso && abierto) {
      evento.preventDefault();
      lineas[(lineas.indexOf(document.activeElement as HTMLElement) + paso + lineas.length) % lineas.length]?.focus();
    }
  }

  return (
    <div ref={caja} className="desplegable" onKeyDown={moverse} onBlur={(evento) => evento.relatedTarget && !caja.current?.contains(evento.relatedTarget) && setAbierto(false)}>
      <button type="button" aria-haspopup="menu" aria-expanded={abierto} aria-label={etiqueta} onClick={() => setAbierto(!abierto)}>{texto}</button>
      {abierto && <div className="desplegado" role="menu" onClick={() => setAbierto(false)}>{children}</div>}
    </div>
  );
}
