"use client";

import { useEffect, useEffectEvent, useOptimistic, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { mover } from "@/acciones/raid";
import { useTextos } from "@/lib/idioma/cliente";
import { roles } from "@/lib/textos";
import type { DatosTablero, Persona } from "@/lib/tipos";
import { useAccion } from "../accion";
import { Icono } from "../muestras";

const POR_GRUPO = 5;
const AVISOS = { VOY: "", TARDE: "Tarde", DUDA: "No sabe", NO: "No viene" };

interface Lugar {
  grupo: number | null;
  posicion: number | null;
}

/** Cómo quedan los grupos si alguien pasa a otro lugar. Si estaba ocupado, los dos cambian de lugar. */
function reubicar(gente: Persona[], { id, grupo, posicion }: Lugar & { id: number }): Persona[] {
  const suyo = gente.find((persona) => persona.id === id)!;
  return gente.map((persona) => {
    if (persona.id === id) {
      return { ...persona, grupo, posicion };
    }
    return grupo && persona.grupo === grupo && persona.posicion === posicion ? { ...persona, grupo: suyo.grupo, posicion: suyo.posicion } : persona;
  });
}

/** Los grupos. La guild los ve; quien los arma arrastra a cada uno a su lugar, o lo toca y después toca el lugar. */
export function Tablero({ evento, datos, armar }: { evento: number; datos: DatosTablero; armar?: boolean }) {
  const { t } = useTextos();
  const enrutador = useRouter();
  const [hacer] = useAccion();
  const [gente, moverYa] = useOptimistic(datos.gente, reubicar);
  const [elegido, setElegido] = useState<number | null>(null);
  const [levantado, setLevantado] = useState<{ id: number; ancho: number } | null>(null);
  const tablero = useRef<HTMLDivElement>(null);
  const fantasma = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ id: number; x: number; y: number; ancho: number; espera?: ReturnType<typeof setTimeout>; levantado: boolean } | null>(null);
  const saltarToque = useRef(false);

  function pasar(id: number, lugar: Lugar) {
    const persona = gente.find((una) => una.id === id);
    setElegido(null);
    if (persona && (persona.grupo !== lugar.grupo || persona.posicion !== lugar.posicion)) {
      hacer(() => {
        moverYa({ id, ...lugar });
        return mover(evento, id, lugar.grupo, lugar.posicion);
      });
    }
  }

  /* El lugar que hay en un punto de la pantalla: uno de un grupo, o la lista de los que no tienen. */
  function lugarEn(x: number, y: number): HTMLElement | null {
    const lugar = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-lugar]") ?? null;
    return lugar && tablero.current?.contains(lugar) ? lugar : null;
  }

  function leerLugar(lugar: HTMLElement): Lugar {
    const [grupo, posicion] = lugar.dataset.lugar!.split("-").map(Number);
    return grupo ? { grupo, posicion } : { grupo: null, posicion: null };
  }

  function marcarDestino(lugar: HTMLElement | null) {
    tablero.current?.querySelectorAll(".es-destino").forEach((uno) => uno !== lugar && uno.classList.remove("es-destino"));
    lugar?.classList.add("es-destino");
  }

  function seguir() {
    const actual = arrastre.current;
    if (actual?.levantado) {
      fantasma.current?.style.setProperty("left", `${actual.x}px`);
      fantasma.current?.style.setProperty("top", `${actual.y}px`);
      marcarDestino(lugarEn(actual.x, actual.y));
    }
  }

  function levantar() {
    const actual = arrastre.current;
    if (actual) {
      actual.levantado = true;
      setElegido(null);
      setLevantado({ id: actual.id, ancho: actual.ancho });
    }
  }

  function soltar(cancelado: boolean) {
    const actual = arrastre.current;
    arrastre.current = null;
    if (!actual) {
      return;
    }
    clearTimeout(actual.espera);
    marcarDestino(null);
    setLevantado(null);
    if (actual.levantado) {
      // Al soltar, el navegador también avisa un toque: ese no cuenta.
      saltarToque.current = true;
      setTimeout(() => { saltarToque.current = false; }, 0);
      const lugar = cancelado ? null : lugarEn(actual.x, actual.y);
      if (lugar) {
        pasar(actual.id, leerLugar(lugar));
      }
    }
  }

  /* Con el mouse se levanta al moverlo; con el dedo, al dejarlo apoyado un momento, así se puede seguir bajando la página. */
  function apoyar(evento: React.PointerEvent<HTMLElement>, id: number) {
    if (!armar || evento.button || arrastre.current) {
      return;
    }
    const conMouse = evento.pointerType === "mouse";
    arrastre.current = {
      id, x: evento.clientX, y: evento.clientY, ancho: evento.currentTarget.offsetWidth, levantado: false,
      espera: conMouse ? undefined : setTimeout(levantar, 220),
    };
  }

  const alMover = useEffectEvent((evento: PointerEvent) => {
    const actual = arrastre.current;
    if (!actual) {
      return;
    }
    const lejos = Math.hypot(evento.clientX - actual.x, evento.clientY - actual.y) > 7;
    if (actual.levantado) {
      actual.x = evento.clientX;
      actual.y = evento.clientY;
      seguir();
    } else if (lejos && actual.espera) {
      soltar(true);
    } else if (lejos) {
      actual.x = evento.clientX;
      actual.y = evento.clientY;
      levantar();
    }
  });
  const alSoltar = useEffectEvent((evento: PointerEvent) => soltar(evento.type === "pointercancel"));
  /* Al volver a la pestaña puede haber cambios de otro officer. */
  const alVolver = useEffectEvent(() => !document.hidden && !arrastre.current && enrutador.refresh());

  useEffect(() => {
    if (!armar) {
      return;
    }
    const frenar = (evento: TouchEvent) => arrastre.current?.levantado && evento.preventDefault();
    const mueve = (evento: PointerEvent) => alMover(evento);
    const suelta = (evento: PointerEvent) => alSoltar(evento);
    const vuelve = () => alVolver();
    document.addEventListener("pointermove", mueve);
    document.addEventListener("pointerup", suelta);
    document.addEventListener("pointercancel", suelta);
    document.addEventListener("touchmove", frenar, { passive: false });
    document.addEventListener("visibilitychange", vuelve);
    return () => {
      document.removeEventListener("pointermove", mueve);
      document.removeEventListener("pointerup", suelta);
      document.removeEventListener("pointercancel", suelta);
      document.removeEventListener("touchmove", frenar);
      document.removeEventListener("visibilitychange", vuelve);
    };
  }, [armar]);

  /* Cerca del borde de arriba o de abajo, la página se corre sola. */
  const correr = useEffectEvent(() => {
    const y = arrastre.current?.y ?? 200;
    const paso = y < 90 ? -10 : y > window.innerHeight - 70 ? 10 : 0;
    if (paso) {
      window.scrollBy(0, paso);
      seguir();
    }
  });
  const alLevantar = useEffectEvent(() => seguir());
  useEffect(() => {
    if (!levantado) {
      return;
    }
    alLevantar();
    const reloj = setInterval(() => correr(), 16);
    return () => clearInterval(reloj);
  }, [levantado]);

  function tocar(evento: React.MouseEvent) {
    if (!armar || saltarToque.current) {
      return;
    }
    const blanco = evento.target as Element;
    const persona = Number(blanco.closest<HTMLElement>("[data-persona]")?.dataset.persona) || null;
    const lugar = blanco.closest<HTMLElement>("[data-lugar]");
    if (elegido && lugar && persona !== elegido && !(persona && lugar.dataset.lugar === "0-0")) {
      pasar(elegido, leerLugar(lugar));
    } else if (persona) {
      setElegido(persona === elegido ? null : persona);
    }
  }

  function ficha(persona: Persona) {
    const aviso = persona.respuesta ? AVISOS[persona.respuesta] : "Cambió de personaje";
    const decir = [t(`${persona.nombre}, ${persona.clase}, ${roles[persona.rol]}`), aviso && t(aviso), persona.comentario].filter(Boolean).join(". ");
    const datosDeFicha = {
      className: `ficha persona ${persona.soy_yo ? "es-yo" : ""} ${elegido === persona.id ? "esta-elegida" : ""} ${levantado?.id === persona.id ? "se-mueve" : ""}`,
      "data-clase": persona.clase,
      "data-persona": persona.id,
      title: decir,
    };
    const contenido = <><span><b>{persona.nombre}</b>{aviso && <small>{t(aviso)}</small>}</span><Icono rol={persona.rol} /></>;
    return armar
      ? <button type="button" {...datosDeFicha} aria-pressed={elegido === persona.id} aria-label={decir} onPointerDown={(evento) => apoyar(evento, persona.id)} onContextMenu={(evento) => evento.preventDefault()}>{contenido}</button>
      : <div {...datosDeFicha}>{contenido}</div>;
  }

  const sueltos = gente.filter((persona) => !persona.grupo);
  const elQueVuela = gente.find((persona) => persona.id === levantado?.id);
  return (
    <div ref={tablero} className={`tablero ${armar ? "" : "quieto"} ${elegido ? "esta-eligiendo" : ""} ${levantado ? "esta-arrastrando" : ""}`}
      onClick={tocar} onKeyDown={(evento) => evento.key === "Escape" && setElegido(null)}>
      <div className="grupos">
        {datos.grupos.map((nombre, indice) => {
          const suyos = gente.filter((persona) => persona.grupo === indice + 1);
          return (armar || suyos.length > 0) && (
            <section key={nombre} className="grupo">
              <h3>{t(nombre.charAt(0).toUpperCase() + nombre.slice(1))} <span>{t(`${suyos.length} de ${POR_GRUPO}`)}</span></h3>
              <ol>
                {Array.from({ length: POR_GRUPO }, (_, lugar) => {
                  const persona = suyos.find((una) => una.posicion === lugar + 1);
                  return (
                    <li key={lugar} data-lugar={`${indice + 1}-${lugar + 1}`}>
                      {persona ? ficha(persona) : armar ? <button type="button" className="libre">{t("Libre")}</button> : <div className="libre">{t("Libre")}</div>}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
      {armar && (
        <section className="sueltos" data-lugar="0-0">
          <h3>{t("Sin grupo")} <span>{sueltos.length}</span></h3>
          <div className="sueltos-lista">
            {sueltos.length ? sueltos.map((persona) => <div key={persona.id}>{ficha(persona)}</div>) : <p>{t("Ya están todos ubicados.")}</p>}
          </div>
        </section>
      )}
      {levantado && elQueVuela && (
        <div ref={fantasma} className="ficha persona fantasma" data-clase={elQueVuela.clase} aria-hidden="true" style={{ width: levantado.ancho }}>
          <span><b>{elQueVuela.nombre}</b></span><Icono rol={elQueVuela.rol} />
        </div>
      )}
    </div>
  );
}
