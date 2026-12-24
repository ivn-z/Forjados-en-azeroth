import type { ReactNode } from "react";
import { BotonesDeIdioma } from "@/componentes/idioma";

export default function Ingreso({ children }: { children: ReactNode }) {
  return (
    <>
      <BotonesDeIdioma />
      <main className="ingreso">{children}</main>
    </>
  );
}
