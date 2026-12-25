"use client";

import { createContext, use, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useTextos } from "@/lib/idioma/cliente";
import { clases, opcionesDeRol } from "@/lib/textos";

export type Valores = Record<string, string>;

const FALTA = "falta";

interface Formulario {
  fallas: Valores;
  quitar: (nombre: string) => void;
}

const Contexto = createContext<Formulario>({ fallas: {}, quitar: () => {} });

/** Pone las fallas de un formulario al alcance de sus campos. */
export function ConFallas({ formulario, children }: { formulario: Formulario; children: ReactNode }) {
  return <Contexto value={formulario}>{children}</Contexto>;
}

/**
 * Lee un formulario al mandarlo. Si falta algo obligatorio, o revisar encuentra otra cosa,
 * lo marca en su campo y devuelve null.
 */
export function useFormulario(obligatorios: string[] = []) {
  const [fallas, setFallas] = useState<Valores>({});

  function leer(evento: FormEvent<HTMLFormElement>, revisar?: (valores: Valores) => Valores): Valores | null {
    const formulario = evento.currentTarget;
    const valores = Object.fromEntries([...new FormData(formulario)].map(([nombre, valor]) => [nombre, String(valor)]));
    const nuevas = {
      ...revisar?.(valores),
      ...Object.fromEntries(obligatorios.filter((nombre) => !valores[nombre]?.trim()).map((nombre) => [nombre, FALTA])),
    };
    setFallas(nuevas);
    const primero = [...formulario.elements].find((campo) => (campo as HTMLInputElement).name in nuevas);
    if (primero) {
      (primero as HTMLElement).focus();
      return null;
    }
    return valores;
  }

  return { fallas, leer, quitar: (nombre: string) => setFallas(({ [nombre]: _suya, ...demas }) => demas) };
}

interface DatosDeCampo {
  nombre: string;
  etiqueta: string;
  ayuda?: ReactNode;
  medida?: "medio" | "corto" | "cuarto" | "largo";
}

/** Lo que comparten todos los campos: la etiqueta, la ayuda y el aviso de lo que está mal. */
function useCampo({ nombre, etiqueta, ayuda, medida }: DatosDeCampo) {
  const { t } = useTextos();
  const { fallas, quitar } = use(Contexto);
  const id = useId();
  const falla = fallas[nombre] === FALTA ? `Falta completar: ${etiqueta}.` : fallas[nombre];
  return {
    t,
    clase: `campo ${medida ?? ""}`,
    atributos: {
      id,
      name: nombre,
      "aria-invalid": falla ? true : undefined,
      "aria-describedby": falla || ayuda ? `${id}-ayuda` : undefined,
      onInput: falla ? () => quitar(nombre) : undefined,
    },
    pie: (falla || ayuda) && (
      <div id={`${id}-ayuda`}>
        {falla && <p className="falla">{t(falla)}</p>}
        {ayuda && <p className="ayuda">{typeof ayuda === "string" ? t(ayuda) : ayuda}</p>}
      </div>
    ),
  };
}

type Extra<T> = Omit<T, "name" | "id" | "className" | "onInput">;

/* La key es el nombre: si en el mismo lugar aparece otro campo, empieza vacío en lugar de heredar lo escrito. */

export function Entrada({ nombre, etiqueta, ayuda, medida, placeholder, ...otros }: DatosDeCampo & Extra<InputHTMLAttributes<HTMLInputElement>>) {
  const { t, clase, atributos, pie } = useCampo({ nombre, etiqueta, ayuda, medida });
  return (
    <div className={clase}>
      <label htmlFor={atributos.id}>{t(etiqueta)}</label>
      <input key={nombre} type="text" autoComplete="off" placeholder={placeholder && t(placeholder)} {...otros} {...atributos} />
      {pie}
    </div>
  );
}

export function Parrafo({ nombre, etiqueta, ayuda, medida, placeholder, ...otros }: DatosDeCampo & Extra<TextareaHTMLAttributes<HTMLTextAreaElement>>) {
  const { t, clase, atributos, pie } = useCampo({ nombre, etiqueta, ayuda, medida });
  return (
    <div className={clase}>
      <label htmlFor={atributos.id}>{t(etiqueta)}</label>
      <textarea key={nombre} placeholder={placeholder && t(placeholder)} {...otros} {...atributos} />
      {pie}
    </div>
  );
}

interface DatosDeLista extends DatosDeCampo, Extra<SelectHTMLAttributes<HTMLSelectElement>> {
  opciones: [string | number, string][];
  /** El renglón que no elige nada. */
  vacia?: string;
  /** Las opciones son nombres propios: no se traducen. */
  nombres?: boolean;
}

export function Lista({ nombre, etiqueta, ayuda, medida, opciones, vacia, nombres, ...otros }: DatosDeLista) {
  const { t, clase, atributos, pie } = useCampo({ nombre, etiqueta, ayuda, medida });
  return (
    <div className={clase}>
      <label htmlFor={atributos.id}>{t(etiqueta)}</label>
      <select key={nombre} {...otros} {...atributos}>
        {vacia !== undefined && <option value="">{t(vacia)}</option>}
        {opciones.map(([valor, texto]) => <option key={valor} value={valor}>{nombres ? texto : t(texto)}</option>)}
      </select>
      {pie}
    </div>
  );
}

/** Una contraseña, con el ojo para verla mientras se escribe. */
export function Clave({ nombre, etiqueta, ayuda, medida, nueva }: DatosDeCampo & { nueva?: boolean }) {
  const { t, clase, atributos, pie } = useCampo({ nombre, etiqueta, ayuda, medida });
  const [visible, setVisible] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  return (
    <div className={clase}>
      <label htmlFor={atributos.id}>{t(etiqueta)}</label>
      <div className="clave">
        <input key={nombre} ref={entrada} type={visible ? "text" : "password"} autoComplete={nueva ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false} {...atributos} />
        <button type="button" aria-label={t(visible ? "Ocultar la contraseña" : "Mostrar la contraseña")} onClick={() => { setVisible(!visible); entrada.current?.focus(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M4 20 20 4" />}
          </svg>
        </button>
      </div>
      {pie}
    </div>
  );
}

export function Tilde({ nombre, etiqueta, ayuda, ...otros }: DatosDeCampo & Extra<InputHTMLAttributes<HTMLInputElement>>) {
  const { t, clase, atributos, pie } = useCampo({ nombre, etiqueta, ayuda });
  return (
    <div className={clase}>
      <label className="tilde"><input type="checkbox" {...otros} {...atributos} />{t(etiqueta)}</label>
      {pie}
    </div>
  );
}

export interface Opcion {
  valor: string | number;
  texto: string;
  detalle?: string;
  clase?: string;
  icono?: string;
  /** Es un nombre propio: no se traduce. */
  propio?: boolean;
}

interface DatosDeOpciones extends DatosDeCampo {
  opciones: Opcion[];
  elegida?: string | number | null;
  chicas?: boolean;
  /** La pregunta ya está escrita arriba: la etiqueta queda solo para los lectores de pantalla. */
  sinEtiqueta?: boolean;
  alElegir?: (valor: string) => void;
}

/** Opciones grandes, con su ícono: se elige una y recién después se confirma. */
export function Opciones({ nombre, etiqueta, ayuda, opciones, elegida, chicas, sinEtiqueta, alElegir }: DatosDeOpciones) {
  const { t, clase, atributos, pie } = useCampo({ nombre, etiqueta, ayuda });
  return (
    <fieldset className={clase} role="radiogroup" aria-invalid={atributos["aria-invalid"]} aria-describedby={atributos["aria-describedby"]}>
      <legend className={sinEtiqueta ? "solo-lector" : undefined}>{t(etiqueta)}</legend>
      <div className={`opciones ${chicas ? "chicas" : ""}`}>
        {opciones.map((una) => (
          <label key={una.valor} className="opcion" data-clase={una.clase} data-icono={una.icono}>
            <input type="radio" name={nombre} value={una.valor} defaultChecked={una.valor === elegida}
              onChange={(evento) => { atributos.onInput?.(); alElegir?.(evento.target.value); }} />
            <span>{una.propio ? una.texto : t(una.texto)}{una.detalle && <small>{t(una.detalle)}</small>}</span>
          </label>
        ))}
      </div>
      {pie}
    </fieldset>
  );
}

/** En la beta se puede dejar vacío: la base le pone Forever. */
export function Apellido({ beta, etiqueta = "Apellido del personaje", puesto }: { beta: boolean; etiqueta?: string; puesto?: string | null }) {
  return <Entrada nombre="apellido" etiqueta={etiqueta} medida="medio" maxLength={40} defaultValue={puesto ?? ""} {...(beta && { placeholder: "Opcional", ayuda: "Si lo dejás vacío, queda Forever." })} />;
}

export function OpcionesDeClase({ elegida }: { elegida?: string }) {
  return <Opciones nombre="clase" etiqueta="Clase" chicas elegida={elegida} opciones={clases.map(([valor, texto]) => ({ valor, texto, clase: texto }))} />;
}

export function OpcionesDeRol({ elegida }: { elegida?: string }) {
  return <Opciones nombre="rol" etiqueta="Rol" chicas elegida={elegida} opciones={opcionesDeRol.map(([valor, texto]) => ({ valor, texto, icono: valor }))} />;
}
