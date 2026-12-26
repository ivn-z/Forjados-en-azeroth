import type { ReactNode } from "react";
import { ficha, nombreEn, type Idioma } from "@/lib/items";
import type { Item } from "@/lib/tipos";

/* Piezas que solo muestran algo. Reciben los textos ya traducidos, así sirven en el servidor y en el navegador. */

export function Panel({ id, titulo, botones, children }: { id?: string; titulo?: string; botones?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel" id={id}>
      {titulo && (
        <header className="panel-cabeza">
          <h2>{titulo}</h2>
          {botones && <div className="botones">{botones}</div>}
        </header>
      )}
      <div className="panel-cuerpo">{children}</div>
    </section>
  );
}

/** El nombre del lugar, en grande, y al costado sus botones. La escena decide el cuadro de fondo y los colores de toda la página. */
export function Titulo({ escena, titulo, bajada, reloj, children }: { escena: string; titulo: string; bajada?: ReactNode; reloj?: ReactNode; children?: ReactNode }) {
  return (
    <header className={`titulo es-${escena}`}>
      <div>
        <h1>{titulo}</h1>
        {bajada && <p className="bajada">{bajada}</p>}
      </div>
      {(reloj || children) && (
        <div className="costado">
          {reloj}
          {children && <div className="botones">{children}</div>}
        </div>
      )}
    </header>
  );
}

/** Una tarjeta de una lista: el ícono, el texto, algo a la derecha y sus botones. */
export function Tarjeta({ icono, extra, botones, conMarca, children }: { icono?: ReactNode; extra?: ReactNode; botones?: ReactNode; conMarca?: boolean; children: ReactNode }) {
  return (
    <li className={`tarjeta ${conMarca ? "con-marca" : ""}`}>
      <div className={`tarjeta-cuerpo ${icono ? "" : "sin-icono"}`}>
        {icono}
        <div>{children}</div>
        {extra}
      </div>
      {botones && <div className="tarjeta-botones">{botones}</div>}
    </li>
  );
}

export function Cara({ clase, icono }: { clase?: string | null; icono?: string }) {
  return <span className="cara" data-clase={clase ?? undefined} data-icono={icono} />;
}

interface DatosDeCasilla {
  item: Pick<Item, "id_juego" | "calidad" | "icono">;
  idioma: Idioma;
  cantidad?: number;
  /** Hace falta cuando va sola. Si no, el nombre ya está escrito al lado. */
  nombre?: string;
}

/** El cuadrito de un ítem, con su ícono, el color de su calidad y, si hace falta, cuántos hay. */
export function Casilla({ item, idioma, cantidad, nombre }: DatosDeCasilla) {
  const datos = { className: "casilla", "data-calidad": item.calidad };
  const contenido = (
    <>
      {item.icono && <img src={item.icono} alt="" width={60} height={60} loading="lazy" />}
      {cantidad !== undefined && <b>{cantidad}</b>}
    </>
  );
  const paraQuienNoVe = nombre ? { "aria-label": nombre } : { tabIndex: -1, "aria-hidden": true };
  return item.id_juego ? <a {...datos} {...ficha(item.id_juego, idioma)} {...paraQuienNoVe}>{contenido}</a> : <span {...datos}>{contenido}</span>;
}

/** El nombre de un ítem en el idioma elegido. Al pasar por encima se ve su ficha de Wowhead. */
export function NombreDeItem({ item, idioma }: { item: Pick<Item, "item" | "item_en" | "id_juego" | "calidad">; idioma: Idioma }) {
  const nombre = nombreEn(idioma, item.item, item.item_en);
  const datos = { className: "item", "data-calidad": item.calidad };
  return item.id_juego ? <a {...datos} {...ficha(item.id_juego, idioma)}>{nombre}</a> : <span {...datos}>{nombre}</span>;
}

export function Icono({ rol }: { rol: string }) {
  const dibujos: Record<string, string> = {
    TANQUE: "M8 1 14 3v5c0 3.5-2.5 6-6 7-3.5-1-6-3.5-6-7V3z",
    HEALER: "M6 2h4v4h4v4h-4v4H6v-4H2V6h4z",
    DPS: "M9.5 1 3 9h4l-1.5 6L13 7H9z",
  };
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d={dibujos[rol]} /></svg>;
}
