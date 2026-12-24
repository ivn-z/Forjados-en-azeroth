"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTextos } from "@/lib/idioma/cliente";
import { leerItem, numeroDeItem } from "@/lib/items";
import type { ItemHallado } from "@/lib/tipos";

/** Los ítems que son solo de Forever tienen números altos: sirve para distinguir dos que se llaman igual. */
const DESDE_FOREVER = 200000;

interface Datos {
  id?: string;
  nombre?: string;
  texto: string;
  invalido?: boolean;
  descrito?: string;
  alEscribir: (texto: string) => void;
  alElegir: (item: ItemHallado) => void;
}

/** Busca ítems por nombre, en los dos idiomas, por número o con el link de Wowhead. */
export function Buscador({ id, nombre, texto, invalido, descrito, alEscribir, alElegir }: Datos) {
  const { t, items: idioma } = useTextos();
  const lista = useId();
  const [hallados, setHallados] = useState<ItemHallado[] | null>(null);
  const [actual, setActual] = useState(0);
  const pedido = useRef<AbortController | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nombreDe = (item: ItemHallado) => (idioma === "en" ? item.nombre_en ?? item.nombre : item.nombre);

  function cerrar() {
    clearTimeout(espera.current);
    pedido.current?.abort();
    setHallados(null);
  }

  useEffect(() => () => {
    clearTimeout(espera.current);
    pedido.current?.abort();
  }, []);

  async function buscar(escrito: string) {
    pedido.current?.abort();
    const este = new AbortController();
    pedido.current = este;
    const numero = numeroDeItem(escrito);
    try {
      const respuesta = await fetch(`/buscar-items?texto=${encodeURIComponent(numero ?? escrito.trim())}`, { signal: este.signal });
      let lineas: ItemHallado[] = respuesta.ok ? await respuesta.json() : [];
      if (!lineas.length && numero) {
        const leido = await leerItem(numero);
        lineas = leido ? [leido] : [];
      }
      if (!este.signal.aborted) {
        setHallados(lineas);
        setActual(0);
      }
    } catch {
      // Se escribió otra letra: este pedido ya no importa.
    }
  }

  function escribir(escrito: string) {
    alEscribir(escrito);
    clearTimeout(espera.current);
    if (escrito.trim().length < 2) {
      cerrar();
    } else {
      espera.current = setTimeout(() => buscar(escrito), 220);
    }
  }

  function elegir(item: ItemHallado | undefined) {
    if (item) {
      cerrar();
      alElegir(item);
    }
  }

  function apretar(evento: React.KeyboardEvent) {
    const paso = evento.key === "ArrowDown" ? 1 : evento.key === "ArrowUp" ? -1 : 0;
    if (paso && hallados?.length) {
      evento.preventDefault();
      setActual((actual + paso + hallados.length) % hallados.length);
    } else if (evento.key === "Enter") {
      evento.preventDefault();
      elegir(hallados?.[actual]);
    } else if (evento.key === "Escape" && hallados) {
      evento.preventDefault();
      evento.stopPropagation();
      cerrar();
    }
  }

  /* Cuántos hay en el banco o, si hay otro que se llama igual, cuál es. */
  function detalle(item: ItemHallado): string {
    const iguales = hallados!.filter((otro) => nombreDe(otro) === nombreDe(item)).length > 1;
    return item.hay ? `hay ${item.hay}` : iguales && item.id_juego ? `${item.id_juego > DESDE_FOREVER ? "de Forever, " : ""}nº ${item.id_juego}` : "";
  }

  return (
    <div className="buscador">
      <input id={id} name={nombre} type="text" role="combobox" autoComplete="off" spellCheck={false} maxLength={120} placeholder={t("Nombre, número o link de Wowhead")}
        aria-expanded={!!hallados} aria-controls={lista} aria-activedescendant={hallados?.length ? `${lista}-${actual}` : undefined} aria-invalid={invalido || undefined} aria-describedby={descrito}
        value={texto} onChange={(evento) => escribir(evento.target.value)} onKeyDown={apretar} onBlur={() => setTimeout(cerrar, 150)} />
      {hallados && (
        <div className="hallados" id={lista} role="listbox" onMouseDown={(evento) => evento.preventDefault()}>
          {hallados.length === 0 && <p className="hallado">{t("No encontré ningún ítem. Probá con otra palabra o pegá su link de Wowhead.")}</p>}
          {hallados.map((item, indice) => (
            <button key={item.id ?? `j${item.id_juego}`} type="button" id={`${lista}-${indice}`} role="option" aria-selected={indice === actual} className="hallado" data-calidad={item.calidad}
              ref={(boton) => { if (indice === actual) { boton?.scrollIntoView({ block: "nearest" }); } }} onClick={() => elegir(item)}>
              {item.icono && <img src={item.icono} alt="" width={40} height={40} />}
              <span className="item">{nombreDe(item)}</span><small>{t(detalle(item))}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
