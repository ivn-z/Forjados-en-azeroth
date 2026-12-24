"use client";

import { useTransition } from "react";
import { salir } from "@/acciones/ingreso";
import { useTextos } from "@/lib/idioma/cliente";

export function Salir() {
  const { t } = useTextos();
  const [yendo, empezar] = useTransition();
  return <button type="button" className="boton" disabled={yendo} onClick={() => empezar(() => salir())}>{t("Salir")}</button>;
}
