import Link from "next/link";
import { traductor } from "@/lib/idioma/servidor";
import { sesion } from "@/lib/sesion";
import type { Permiso } from "@/lib/tipos";
import { Yendo } from "./barra";

type Parte = { ruta: string; texto: string; detalle: string; icono: string; permiso?: Permiso };

const BANCO: Parte[] = [
  { ruta: "/banco", texto: "Qué hay", detalle: "pedí lo que necesites", icono: "banco" },
  { ruta: "/banco/pedidos", texto: "Mis pedidos", detalle: "en qué quedaron", icono: "pedidos" },
  { ruta: "/banco/movimientos", texto: "Movimientos", detalle: "quién dejó y quién sacó", icono: "movimientos" },
  { ruta: "/banco/resolver", texto: "Por resolver", detalle: "pedidos de la guild", icono: "resolver", permiso: "BANCO" },
  { ruta: "/banco/actualizar", texto: "Actualizar", detalle: "contar lo que hay", icono: "actualizar", permiso: "BANCO" },
];

const MIEMBROS: Parte[] = [
  { ruta: "/miembros", texto: "La guild", detalle: "quién es quién", icono: "guild" },
  { ruta: "/miembros/altas", texto: "Altas y bajas", detalle: "quién entra y quién sale", icono: "altas", permiso: "MIEMBROS" },
  { ruta: "/miembros/cuentas", texto: "Cuentas y permisos", detalle: "quién puede qué", icono: "cuentas", permiso: "CUENTAS" },
];

/** Las partes de una sección que esta persona puede ver. Si es una sola, no hacen falta. */
export async function Partes({ de, actual }: { de: "banco" | "miembros"; actual: string }) {
  const [{ permisos }, t] = await Promise.all([sesion(), traductor()]);
  const partes = (de === "banco" ? BANCO : MIEMBROS).filter(({ permiso }) => !permiso || permisos.includes(permiso));
  return partes.length > 1 && (
    <nav>
      <ul className="piezas partes">
        {partes.map(({ ruta, texto, detalle, icono }) => (
          <li key={ruta}>
            <Link className={`pieza ${ruta === actual ? "es-elegida" : ""}`} href={ruta} aria-current={ruta === actual ? "page" : undefined}>
              <span className="pieza-icono" data-icono={icono} /><b>{t(texto)}</b><small>{t(detalle)}</small><Yendo />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
