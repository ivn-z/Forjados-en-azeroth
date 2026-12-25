"use client";

import { useState } from "react";
import { pedir } from "@/acciones/banco";
import { useTextos } from "@/lib/idioma/cliente";
import type { Idioma } from "@/lib/items";
import { comoSeLeyo, dondeEsta, leidas, nombreDePestania, ultimaLectura } from "@/lib/pestanias";
import { tipos } from "@/lib/textos";
import type { ItemDelBanco, Pestania } from "@/lib/tipos";
import { Pie, useAccion } from "../accion";
import { ConFallas, Entrada, Lista, useFormulario } from "../campos";
import { useIdioma } from "../idioma";
import { Casilla, NombreDeItem, Tarjeta } from "../muestras";
import { Ventana } from "../ventana";

const plano = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Todo lo que hay, con el filtro en el momento: el nombre se busca en los dos idiomas. */
export function QueHay({ items, pestanias }: { items: ItemDelBanco[]; pestanias: Pestania[] }) {
  const { t, items: idioma } = useTextos();
  const elegir = useIdioma();
  const [buscar, setBuscar] = useState("");
  const [tipo, setTipo] = useState("");
  const [pestania, setPestania] = useState("");
  const [pedido, setPedido] = useState<ItemDelBanco | null>(null);
  const elegida = pestanias.find(({ numero }) => String(numero) === pestania);
  const vistos = items.filter((item) => (!tipo || item.tipo === tipo) && (!elegida || item.id in elegida.items) && plano(`${item.nombre} ${item.nombre_en ?? ""}`).includes(plano(buscar.trim())));
  const ultima = ultimaLectura(pestanias);
  const sinLeer = pestanias.filter((una) => !una.leida_el).map((una) => nombreDePestania(una, t));
  const medida = ultima ? "cuarto" : "corto";
  return (
    <>
      <div className="campos filtros">
        <Entrada nombre="buscar" etiqueta="Buscar" medida={medida} type="search" placeholder="Nombre del ítem" value={buscar} onChange={(evento) => setBuscar(evento.target.value)} />
        <Lista nombre="tipo" etiqueta="Tipo" medida={medida} vacia="Todos" opciones={tipos} value={tipo} onChange={(evento) => setTipo(evento.target.value)} />
        {ultima && <Lista nombre="pestania" etiqueta="Pestaña en el juego" medida={medida} vacia="Todas" nombres opciones={leidas(pestanias).map((una) => [una.numero, nombreDePestania(una, t)])} value={pestania} onChange={(evento) => setPestania(evento.target.value)} />}
        <Lista nombre="idioma" etiqueta="Nombres de los ítems" medida={medida} opciones={[["es", "En español"], ["en", "En inglés"]]} value={idioma} onChange={(evento) => elegir.items(evento.target.value as Idioma)} />
      </div>
      {vistos.length === 0 ? <p className="vacio">{t(elegida && !buscar && !tipo ? "Esa pestaña está vacía." : tipo && !buscar ? "No hay nada de ese tipo en el banco." : items.length ? "No hay nada con ese nombre en el banco." : "El banco está vacío.")}</p> : (
        <ul className="tarjetas">
          {vistos.map((item) => (
            <Tarjeta key={item.id} icono={<Casilla item={item} idioma={idioma} cantidad={item.cantidad} />} botones={<button type="button" className="boton chico" onClick={() => setPedido(item)}>{t("Pedir")}</button>}>
              <h3><NombreDeItem item={{ ...item, item: item.nombre, item_en: item.nombre_en }} idioma={idioma} /></h3>
              <p>{t(tipos.find(([valor]) => valor === item.tipo)![1])}{ultima && dondeEsta(item.id, pestanias) && `, ${t(dondeEsta(item.id, pestanias))}`}</p>
            </Tarjeta>
          ))}
        </ul>
      )}
      {ultima && <p className="credito">{t(comoSeLeyo(ultima))}{sinLeer.length > 0 && ` ${t("Falta leer:")} ${sinLeer.join(", ")}.`}</p>}
      {pedido && <Pedir item={pedido} idioma={idioma} alCerrar={() => setPedido(null)} />}
    </>
  );
}

function Pedir({ item, idioma, alCerrar }: { item: ItemDelBanco; idioma: Idioma; alCerrar: () => void }) {
  const { t } = useTextos();
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["cantidad"]);
  return (
    <Ventana titulo="Pedir al banco" ancho={560} alCerrar={alCerrar} pie={<Pie boton="Pedir" yendo={yendo} alCerrar={alCerrar} />}
      alMandar={(evento) => {
        const datos = formulario.leer(evento);
        if (datos) {
          hacer(() => pedir(item.id, Number(datos.cantidad)), alCerrar);
        }
      }}>
      <ul className="lista">
        <Tarjeta icono={<Casilla item={item} idioma={idioma} cantidad={item.cantidad} />}>
          <h3><NombreDeItem item={{ ...item, item: item.nombre, item_en: item.nombre_en }} idioma={idioma} /></h3>
          <p>{t(`Hay ${item.cantidad} en el banco`)}</p>
        </Tarjeta>
      </ul>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Entrada nombre="cantidad" etiqueta="Cuántos necesitás" type="number" inputMode="numeric" min={1} defaultValue={1} autoFocus />
        </div>
      </ConFallas>
    </Ventana>
  );
}
