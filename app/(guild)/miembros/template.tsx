import type { ReactNode } from "react";
import { OtraParte } from "@/componentes/pasos";

export default function Parte({ children }: { children: ReactNode }) {
  return <OtraParte de="miembros">{children}</OtraParte>;
}
