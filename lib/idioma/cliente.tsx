"use client";

import { createContext, use, type ReactNode } from "react";
import type { Idioma } from "../items";
import { decir } from "./ingles";

const Idiomas = createContext<{ idioma: Idioma; items: Idioma }>({ idioma: "es", items: "es" });

export function ConIdiomas({ idioma, items, children }: { idioma: Idioma; items: Idioma; children: ReactNode }) {
  return <Idiomas value={{ idioma, items }}>{children}</Idiomas>;
}

const igual = (texto: string) => texto;

/** Los textos en el idioma elegido, y el idioma en que van los ítems. */
export function useTextos() {
  const { idioma, items } = use(Idiomas);
  return { t: idioma === "en" ? decir : igual, idioma, items };
}
