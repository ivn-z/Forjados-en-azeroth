"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { actualizarBanco, reconocerItems, type Reconocido } from "@/acciones/banco";
import { useTextos } from "@/lib/idioma/cliente";
import { esDelAddon } from "@/lib/captura";
import { leerItem, leerLista, nombreDeIcono } from "@/lib/items";
import { tipos } from "@/lib/textos";
import type { ItemHallado } from "@/lib/tipos";
import { useAccion } from "../accion";
import { SIN_CONEXION, useAvisos } from "../avisos";
import { Lista, Parrafo, Tilde } from "../campos";
import { Casilla, NombreDeItem, Panel } from "../muestras";
import { Ventana } from "../ventana";
import { Buscador } from "./buscador";
import { PegarCaptura } from "./traer";

const TOPE = 1000000;

/** Lo que se va a guardar: cuántos quedan de cada ítem que cambió, y los ítems que no estaban en el banco. */
interface Borrador {
  sumados: ItemHallado[];
  quedan: Record<string, number>;
}

const VACIO: Borrador = { sumados: [], quedan: {} };
const clave = (item: ItemHallado) => (item.id ? `g${item.id}` : `j${item.id_juego ?? item.nombre.toLowerCase()}`);
const mismo = (uno: ItemHallado, otro: ItemHallado) => clave(uno) === clave(otro) || (!!uno.id_juego && uno.id_juego === otro.id_juego);

/** Suma al borrador un ítem que no estaba, si hace falta, y pone cuántos quedan. */
function anotar(borrador: Borrador, delBanco: ItemHallado[], item: ItemHallado, queda?: number): [Borrador, ItemHallado] {
  const todos = [...delBanco, ...borrador.sumados];
  const suyo = todos.find((otro) => mismo(otro, item)) ?? item;
  return [{
    sumados: todos.includes(suyo) ? borrador.sumados : [...borrador.sumados, suyo],
    quedan: queda === undefined ? borrador.quedan : { ...borrador.quedan, [clave(suyo)]: queda },
  }, suyo];
}

/** Se cambian las cantidades de muchos ítems y se guarda todo junto. */
export function Planilla({ items, miembros, gm }: { items: ItemHallado[]; miembros: { id: number; nombre: string }[]; gm: boolean }) {
  const { t, items: idioma } = useTextos();
  const avisos = useAvisos();
  const [borrador, setBorrador] = useState(VACIO);
  const [buscar, setBuscar] = useState("");
  const [quien, setQuien] = useState("");
  const [pegando, setPegando] = useState(false);
  const [hacer, yendo] = useAccion();
  const planilla = useRef<HTMLDivElement>(null);
  const irA = useRef<string | null>(null);

  const todos = useMemo(() => [...items, ...borrador.sumados.filter((sumado) => !items.some((item) => mismo(item, sumado)))], [items, borrador.sumados]);
  const queda = (item: ItemHallado) => borrador.quedan[clave(item)] ?? item.hay;
  const cambiados = todos.filter((item) => queda(item) !== item.hay);

  /* Avisa antes de irse con cambios sin guardar. */
  const hayCambios = cambiados.length > 0;
  useEffect(() => {
    if (!hayCambios) {
      return;
    }
    const frenar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener("beforeunload", frenar);
    return () => window.removeEventListener("beforeunload", frenar);
  }, [hayCambios]);

  /* Al elegir uno del buscador, lleva a su renglón con la cantidad lista para escribir. */
  useEffect(() => {
    if (irA.current) {
      const cantidad = planilla.current?.querySelector<HTMLInputElement>(`[data-clave="${CSS.escape(irA.current)}"] input`);
      cantidad?.focus();
      cantidad?.scrollIntoView({ block: "center", behavior: "smooth" });
      irA.current = null;
    }
  }, [borrador]);

  function poner(item: ItemHallado, cantidad: number) {
    setBorrador((antes) => anotar(antes, items, item, Math.max(0, Math.min(TOPE, Math.floor(cantidad) || 0)))[0]);
  }

  function elegir(item: ItemHallado) {
    const [nuevo, suyo] = anotar(borrador, items, item);
    irA.current = clave(suyo);
    setBorrador({ ...nuevo });
    setBuscar("");
  }

  function guardar() {
    const cambios = cambiados.map((item) => ({
      gldite: item.id, idJuego: item.id_juego, nombre: item.nombre, ingles: item.nombre_en, calidad: item.calidad, tipo: item.tipo,
      icono: nombreDeIcono(item.icono), habia: item.hay, cantidad: queda(item),
    }));
    hacer(() => actualizarBanco(cambios, quien ? Number(quien) : null), () => { setBorrador(VACIO); setQuien(""); });
  }

  /** Pasa a la planilla una lista pegada. Con todo, lo que no figura queda en cero. */
  function pasar(reconocidos: Reconocido[], leidos: (ItemHallado | null)[], todo: boolean) {
    let nuevo = borrador;
    const contados: Record<string, number> = {};
    const sin: string[] = [];
    reconocidos.forEach((renglon, indice) => {
      const item: ItemHallado | null = renglon.id && renglon.item
        ? { id: renglon.id, id_juego: renglon.id_juego, nombre: renglon.item, nombre_en: renglon.item_en, calidad: renglon.calidad!, tipo: renglon.tipo!, icono: renglon.icono, hay: renglon.hay ?? 0 }
        : leidos[indice];
      if (!item) {
        sin.push(renglon.nombre);
        return;
      }
      const suya = clave(anotar(nuevo, items, item)[1]);
      contados[suya] = (contados[suya] ?? 0) + renglon.cantidad;
      nuevo = anotar(nuevo, items, item, Math.min(TOPE, contados[suya]))[0];
    });
    if (todo) {
      const ausentes = [...items, ...nuevo.sumados].filter((item) => contados[clave(item)] === undefined).map((item) => [clave(item), 0]);
      nuevo = { ...nuevo, quedan: { ...nuevo.quedan, ...Object.fromEntries(ausentes) } };
    }
    setBorrador(nuevo);
    if (sin.length) {
      avisos.falla(`No encontré estos ítems: ${sin.join(", ")}. Agregalos desde el buscador.`);
    }
  }

  return (
    <Panel titulo={t("Actualizar el banco")} botones={<button type="button" className="boton" onClick={() => setPegando(true)}>{t("Pegar una lista")}</button>}>
      <div className="campos filtros">
        <div className="campo medio solo-ancho">
          <label htmlFor="buscar-item">{t("Buscar un ítem")}</label>
          <Buscador id="buscar-item" texto={buscar} alEscribir={setBuscar} alElegir={elegir} />
        </div>
        <div className="campo medio solo-ancho">
          <Lista nombre="quien" etiqueta="Quién lo dejó o lo sacó" vacia="Nadie, es un recuento" nombres opciones={miembros.map(({ id, nombre }) => [id, nombre])} value={quien} onChange={(evento) => setQuien(evento.target.value)} />
        </div>
      </div>
      <div ref={planilla} className="planilla">
        {todos.length === 0 && <p className="vacio">{t("El banco está vacío. Buscá un ítem arriba para sumarlo.")}</p>}
        {tipos.map(([tipo, nombre]) => {
          const suyos = todos.filter((item) => item.tipo === tipo);
          return suyos.length > 0 && [
            <h3 key={tipo}>{t(nombre)}</h3>,
            ...suyos.map((item) => <Renglon key={clave(item)} item={item} queda={queda(item)} idioma={idioma} alPoner={(cantidad) => poner(item, cantidad)} />),
          ];
        })}
      </div>
      {hayCambios && (
        <div className="guardar">
          <b>{t(cambiados.length === 1 ? "1 cambio sin guardar" : `${cambiados.length} cambios sin guardar`)}</b>
          <button type="button" className="boton" disabled={yendo} onClick={() => setBorrador(VACIO)}>{t("Descartar")}</button>
          <button type="button" className="boton caliente" disabled={yendo} onClick={guardar}>{t("Guardar")}</button>
        </div>
      )}
      {pegando && <PegarLista gm={gm} alCerrar={() => setPegando(false)} alPasar={pasar} />}
    </Panel>
  );
}

function Renglon({ item, queda, idioma, alPoner }: { item: ItemHallado; queda: number; idioma: "es" | "en"; alPoner: (cantidad: number) => void }) {
  const { t } = useTextos();
  /* Mientras se escribe se deja el campo como está, aunque quede vacío un momento. */
  const [escrito, setEscrito] = useState<string | null>(null);
  const paso = queda - item.hay;
  return (
    <div className={`renglon ${paso ? "cambio" : ""}`} data-clave={clave(item)}>
      <Casilla item={item} idioma={idioma} />
      <div>
        <NombreDeItem item={{ ...item, item: item.nombre, item_en: item.nombre_en }} idioma={idioma} />
        {paso !== 0 && <small>{t(`había ${item.hay}, ${paso > 0 ? "sumás" : "restás"} ${Math.abs(paso)}`)}</small>}
      </div>
      <div className="cuenta">
        <button type="button" className="boton" aria-label={t("Uno menos")} onClick={() => alPoner(queda - 1)}>−</button>
        <input type="number" min={0} inputMode="numeric" aria-label={t("Cantidad")} value={escrito ?? queda} onFocus={(evento) => evento.target.select()}
          onChange={(evento) => { setEscrito(evento.target.value); alPoner(Number(evento.target.value)); }} onBlur={() => setEscrito(null)} />
        <button type="button" className="boton" aria-label={t("Uno más")} onClick={() => alPoner(queda + 1)}>+</button>
      </div>
    </div>
  );
}

function PegarLista({ gm, alCerrar, alPasar }: { gm: boolean; alCerrar: () => void; alPasar: (reconocidos: Reconocido[], leidos: (ItemHallado | null)[], todo: boolean) => void }) {
  const { t } = useTextos();
  const avisos = useAvisos();
  const [yendo, setYendo] = useState(false);
  const [delAddon, setDelAddon] = useState<string | null>(null);

  async function pasar(evento: React.FormEvent<HTMLFormElement>) {
    const datos = new FormData(evento.currentTarget);
    const texto = String(datos.get("lista"));
    // Lo que copia ForjadosSync no es una lista: tiene su propio repaso.
    if (esDelAddon(texto)) {
      setDelAddon(texto);
      return;
    }
    const renglones = leerLista(texto);
    if (!renglones.length) {
      avisos.falla("No reconocí ningún ítem. Va uno por renglón, con el nombre o el número y la cantidad.");
      return;
    }
    setYendo(true);
    try {
      const reconocidos = await reconocerItems(renglones);
      // Los que no están en el catálogo pero tienen número se leen de Wowhead.
      const leidos = await Promise.all(reconocidos.map((uno) => (!uno.item && uno.id_juego ? leerItem(uno.id_juego) : null)));
      alPasar(reconocidos, leidos, datos.get("todo") === "on");
      alCerrar();
    } catch {
      avisos.falla(SIN_CONEXION);
      setYendo(false);
    }
  }

  if (delAddon) {
    return <PegarCaptura gm={gm} pegado={delAddon} alCerrar={alCerrar} />;
  }
  return (
    <Ventana titulo="Pegar una lista" ancho={600} alCerrar={alCerrar} alMandar={pasar} pie={
      <>
        <button type="button" className="boton" onClick={alCerrar}>{t("Cancelar")}</button>
        <button type="submit" className="boton caliente" disabled={yendo}>{t("Pasar a la planilla")}</button>
      </>
    }>
      <div className="campos">
        <Parrafo nombre="lista" etiqueta="Lista" rows={9} ayuda="Un ítem por renglón, con su nombre o su número y la cantidad. Sirve lo que copian los addons de banco." />
        <Tilde nombre="todo" etiqueta="La lista tiene todo lo que hay" ayuda="Si está prendido, lo que no figure en la lista queda en cero." />
      </div>
    </Ventana>
  );
}
