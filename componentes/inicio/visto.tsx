import type { Resultado } from "@/lib/base";
import { BotonAccion } from "../accion";

/** El casillero con la tilde: ya lo vio, y esa novedad se va del tablón. */
export function Visto({ accion }: { accion: () => Promise<Resultado> }) {
  return (
    <BotonAccion clase="visto" accion={accion} icono={
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <path d="M5.4 7.9c7.4-.7 14.6-.7 21.9-.2.6 7.3.6 14.7.1 22.1-7.3.5-14.6.5-21.9-.1-.6-7.3-.6-14.5-.1-21.8z" />
        <path className="tilde" d="M10.6 17.9c2 2 3.7 4.2 5.1 6.8C19.3 17.3 24.3 10.5 31.4 4.6" />
      </svg>
    }>Entendido</BotonAccion>
  );
}
