"use client";

import type { FormEvent, ReactNode } from "react";
import { useTextos } from "@/lib/idioma/cliente";
import { Enlace } from "../enlace";

interface Datos {
  titulo: string;
  lema: string;
  boton: string;
  yendo: boolean;
  falla: string | null;
  ancha?: boolean;
  segundo?: boolean;
  alMandar: (evento: FormEvent<HTMLFormElement>) => void;
  /** Los links de abajo. Si no se dan, vuelve al ingreso. */
  otras?: ReactNode;
  children: ReactNode;
}

/** El panel de las páginas de afuera: el logo, el título, el formulario y sus otras salidas. */
export function Caja({ titulo, lema, boton, yendo, falla, ancha, segundo, alMandar, otras, children }: Datos) {
  const { t } = useTextos();
  return (
    <div className={`ingreso-caja ${ancha ? "ancha" : ""} ${segundo ? "segundo" : ""}`}>
      <h1>{t(titulo)}</h1>
      <p className="suave">{t(lema)}</p>
      {falla && <p className="nota" role="alert">{t(falla)}</p>}
      <form noValidate onSubmit={(evento) => { evento.preventDefault(); alMandar(evento); }}>
        {children}
        <button type="submit" className="boton caliente" disabled={yendo}>{t(boton)}</button>
      </form>
      <nav className="ingreso-otras">{otras ?? <Enlace className="boton enlace" href="/ingresar">{t("Volver al ingreso")}</Enlace>}</nav>
    </div>
  );
}

export const CLAVE_AYUDA = "Al menos 10 caracteres. Se guarda cifrada: nadie la puede leer.";
export const USUARIO_AYUDA = "De 3 a 30 letras, números, puntos o guiones, sin espacios.";

/** La contraseña se escribe dos veces: si no son iguales, lo dice en la segunda. */
export function compararClaves({ clave, repetida }: Record<string, string>): Record<string, string> {
  return clave && repetida && clave !== repetida ? { repetida: "Las dos contraseñas no son iguales." } : {};
}
