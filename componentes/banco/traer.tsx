"use client";

import { useEffect, useState } from "react";
import { importarCaptura, revisarCaptura } from "@/acciones/banco";
import type { Resultado } from "@/lib/base";
import { esDelAddon, leerCaptura, type Captura } from "@/lib/captura";
import { useTextos } from "@/lib/idioma/cliente";
import { leerItems, nombreDeIcono, type Idioma } from "@/lib/items";
import { comoSeLeyo, lecturaCorta, leidas, nombreDePestania, ultimaLectura } from "@/lib/pestanias";
import type { CambioLeido, ItemHallado, Pestania, Revision } from "@/lib/tipos";
import { useAccion } from "../accion";
import { Parrafo, Tilde } from "../campos";
import { Casilla, NombreDeItem, Panel } from "../muestras";
import { Ventana } from "../ventana";

/** El estado del banco del juego según la última lectura, y la puerta para traer otra. */
export function Traer({ pestanias, gm }: { pestanias: Pestania[]; gm: boolean }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const hay = leidas(pestanias).length > 0;
  return (
    <Panel titulo={t("Traer el banco del juego")} botones={
      <>
        <a className="boton" href="/ForjadosSync.zip" download>{t("Bajar el addon")}</a>
        <button type="button" className="boton caliente" onClick={() => setAbierta(true)}>{t("Pegar la captura")}</button>
      </>
    }>
      {hay ? (
        <ul className="pestanias">
          {pestanias.map((una) => (
            <li key={una.numero} className={una.leida_el ? "" : "sin-leer"}>
              <b>{nombreDePestania(una, t)}</b>
              <small>{t(una.leida_el ? lecturaCorta(una) : "Sin leer")}</small>
            </li>
          ))}
        </ul>
      ) : <p className="suave">{t("Con el addon ForjadosSync no hace falta contar: abrís el banco en el juego, copiás el texto y lo pegás acá.")}</p>}
      <details className="como">
        <summary>{t("Cómo se usa el addon")}</summary>
        <ol>
          <li>{t("Bajá el addon y descomprimilo en esta carpeta del juego:")} <code>World of Warcraft\_forever_\Interface\AddOns</code></li>
          <li>{t("Entrá al juego, abrí el banco de la guild y esperá el aviso en el chat. Solo mira: no mueve nada.")}</li>
          <li>{t("Tocá «Copiar para la web» en la ventana del banco, o escribí /forjados. Apretá Ctrl+C.")}</li>
          <li>{t("Volvé acá, tocá «Pegar la captura» y revisá qué cambia antes de importar.")}</li>
        </ol>
      </details>
      {abierta && <PegarCaptura gm={gm} alCerrar={() => setAbierta(false)} />}
    </Panel>
  );
}

/** Una captura ya revisada contra el banco, y lo que dice Wowhead de los ítems que no estaban en el catálogo. */
interface Revisada {
  captura: Captura;
  revision: Revision;
  nuevos: ItemHallado[];
}

async function revisar(captura: Captura): Promise<Resultado<Revisada>> {
  const resultado = await revisarCaptura(captura);
  if (!resultado.bien) {
    return resultado;
  }
  const faltan = resultado.datos.cambios.filter((uno) => !uno.id).map((uno) => uno.id_juego!);
  return { bien: true, datos: { captura, revision: resultado.datos, nuevos: await leerItems(faltan) } };
}

async function revisarTexto(texto: string): Promise<Resultado<Revisada>> {
  const captura = leerCaptura(texto);
  if (captura) {
    return revisar(captura);
  }
  return { bien: false, error: esDelAddon(texto) ? "El texto está cortado. Copialo entero: en la ventana del addon ya viene todo marcado." : "Eso no es lo que copia el addon. Empieza con «ForjadosSync:»." };
}

/** Se pega el texto o se elige el archivo, se revisa qué cambia y recién ahí se importa. */
export function PegarCaptura({ gm, pegado, alCerrar }: { gm: boolean; pegado?: string; alCerrar: () => void }) {
  const { t } = useTextos();
  const [texto, setTexto] = useState(pegado ?? "");
  const [revisada, setRevisada] = useState<Revisada | null>(null);
  const [hacer, yendo] = useAccion();

  if (revisada) {
    // Si mientras tanto cambió el banco, se vuelve a revisar y se muestra lo nuevo.
    return <Repaso key={revisada.revision.vista} {...revisada} gm={gm} alCerrar={alCerrar} alCambiar={() => hacer(() => revisar(revisada.captura), setRevisada)} />;
  }
  return (
    <Ventana titulo="Traer el banco del juego" ancho={640} alCerrar={alCerrar} alMandar={() => hacer(() => revisarTexto(texto), setRevisada)} pie={
      <>
        <button type="button" className="boton" onClick={alCerrar}>{t("Cancelar")}</button>
        <button type="submit" className="boton caliente" disabled={yendo || !texto.trim()}>{t(yendo ? "Revisando…" : "Revisar")}</button>
      </>
    }>
      <div className="campos">
        <Parrafo nombre="captura" etiqueta="Lo que copiaste del addon" rows={7} spellCheck={false} value={texto} onChange={(evento) => setTexto(evento.target.value)}
          ayuda="También sirve el archivo ForjadosSync.lua que el juego guarda al salir, en WTF, Account, tu cuenta, SavedVariables." />
      </div>
      <label className="boton chico archivo">
        {t("Elegir el archivo")}
        <input type="file" accept=".lua" disabled={yendo} onChange={async (evento) => {
          const archivo = evento.target.files?.[0];
          evento.target.value = "";
          if (archivo) {
            const suyo = await archivo.text();
            hacer(() => revisarTexto(suyo), setRevisada);
          }
        }} />
      </label>
    </Ventana>
  );
}

function Repaso({ captura, revision, nuevos, gm, alCerrar, alCambiar }: Revisada & { gm: boolean; alCerrar: () => void; alCambiar: () => void }) {
  const { t, items: idioma } = useTextos();
  const [hacer, yendo] = useAccion();
  const [esNuestra, setEsNuestra] = useState(revision.nuestra);
  const cambios = revision.cambios.map((uno) => ({ ...uno, ...(uno.id ? null : { ...nuevos.find((otro) => otro.id_juego === uno.id_juego), id: null }) }));
  const bajan = cambios.filter((uno) => uno.cantidad < uno.habia);
  const suben = cambios.filter((uno) => uno.cantidad > uno.habia);
  const [dejar, setDejar] = useState(() => bajan.filter((uno) => uno.dudoso).map((uno) => uno.id!));

  /* El botón de importar aparece donde estaba el de revisar: un doble clic no tiene que importar sin mirar. */
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setVisto(true), 700);
    return () => clearTimeout(espera);
  }, []);

  const traidas = revision.pestanias.filter((una) => una.nueva);
  const sinLeer = revision.pestanias.filter((una) => !una.nueva && !una.antes).map((una) => nombreDePestania(una, t));
  const cuantos = cambios.length - dejar.length;
  const sePuede = traidas.length > 0 && esNuestra;

  function importar() {
    const suyos = nuevos.map((uno) => ({ idJuego: uno.id_juego!, nombre: uno.nombre, ingles: uno.nombre_en, calidad: uno.calidad, tipo: uno.tipo, icono: nombreDeIcono(uno.icono) }));
    hacer(() => importarCaptura(captura, revision.vista, suyos, dejar, !revision.nuestra && esNuestra), alCerrar, alCambiar);
  }

  return (
    <Ventana titulo="Traer el banco del juego" ancho={640} alCerrar={alCerrar} pie={
      <>
        <button type="button" className="boton" onClick={alCerrar}>{t(sePuede ? "Cancelar" : "Cerrar")}</button>
        {sePuede && <button type="button" className="boton caliente" disabled={yendo || !visto} onClick={importar}>{t(cuantos === 0 ? "Anotar la lectura" : cuantos === 1 ? "Importar 1 cambio" : `Importar ${cuantos} cambios`)}</button>}
      </>
    }>
      {traidas.length === 0 ? <p className="nota">{t("Esta captura no trae nada más nuevo que lo que ya está. Abrí el banco en el juego y copiala de nuevo.")}</p> : (
        <>
          <p className="suave">{t(comoSeLeyo(ultimaLectura(traidas)!))}</p>
          <ul className="pestanias">
            {revision.pestanias.map((una) => (
              <li key={una.numero} className={una.nueva ? "" : "sin-leer"}>
                <b>{nombreDePestania(una, t)}</b>
                <small>{t(una.nueva ? "Leída" : una.antes ? "Queda como estaba" : "Sin leer")}</small>
              </li>
            ))}
          </ul>
          {!revision.nuestra && (
            <div className="nota">
              <p>{t(`Esta captura es de «${revision.hermandad}», no de Forjados en Azeroth.`)}</p>
              {gm && <Tilde nombre="nuestra" etiqueta="Es nuestra guild: en el juego se llama así" checked={esNuestra} onChange={(evento) => setEsNuestra(evento.target.checked)} />}
            </div>
          )}
          {!revision.completa && <p className="nota">{t(sinLeer.length === 1 ? "Falta leer una pestaña. Lo que no está en las otras queda como estaba." : `Faltan leer ${sinLeer.length} pestañas. Lo que no está en las otras queda como estaba.`)}</p>}
          {revision.movidos > 0 && <p className="nota">{t(`Después de esa lectura ${revision.movidos === 1 ? "se anotó 1 entrega o depósito" : `se anotaron ${revision.movidos} entregas o depósitos`} en la web. Si ya los moviste en el juego, leé el banco de nuevo.`)}</p>}
          {cambios.length === 0 && <p className="nota bien">{t("El banco de la web ya está igual al del juego.")}</p>}
          {bajan.length > 0 && (
            <>
              <h3 className="pregunta">{t("Bajan")}</h3>
              <p className="suave">{t("Sacale la tilde a lo que quieras dejar como está.")}</p>
              <div className="leidos">
                {bajan.map((uno) => (
                  <Leido key={uno.id} item={uno} idioma={idioma}>
                    <label className="tilde">
                      <span className="solo-lector">{t("Cambiar")} {uno.nombre}</span>
                      <input type="checkbox" checked={!dejar.includes(uno.id!)} onChange={(evento) => setDejar(evento.target.checked ? dejar.filter((id) => id !== uno.id) : [...dejar, uno.id!])} />
                    </label>
                  </Leido>
                ))}
              </div>
            </>
          )}
          {suben.length > 0 && (
            <>
              <h3 className="pregunta">{t("Suben")}</h3>
              <div className="leidos">{suben.map((uno) => <Leido key={uno.id ?? `j${uno.id_juego}`} item={uno} idioma={idioma} />)}</div>
            </>
          )}
        </>
      )}
    </Ventana>
  );
}

function Leido({ item, idioma, children }: { item: CambioLeido; idioma: Idioma; children?: React.ReactNode }) {
  const { t } = useTextos();
  return (
    <div className="renglon">
      <Casilla item={item} idioma={idioma} cantidad={item.cantidad} />
      <div>
        <NombreDeItem item={{ ...item, item: item.nombre, item_en: item.nombre_en }} idioma={idioma} />
        <small>{t(item.habia === 0 ? `Nuevo: ${item.cantidad}` : item.cantidad === 0 ? `Había ${item.habia}, no queda ninguno` : `Había ${item.habia}, hay ${item.cantidad}`)}{item.dudoso && `. ${t("Puede haber más en lo que falta leer.")}`}</small>
      </div>
      {children}
    </div>
  );
}
