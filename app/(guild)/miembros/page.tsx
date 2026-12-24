import type { Metadata } from "next";
import { LaGuild } from "@/componentes/miembros/guild";
import { Panel, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { traductor } from "@/lib/idioma/servidor";
import { sesion } from "@/lib/sesion";
import type { Miembro } from "@/lib/tipos";

export const metadata: Metadata = { title: "Miembros" };

export default async function Pagina() {
  const [miembros, { permisos }, t] = await Promise.all([leer<Miembro[]>("pagina_miembros"), sesion(), traductor()]);
  return (
    <>
      <Titulo escena="campamento" titulo={t("Miembros")} bajada={t(miembros.length === 1 ? "1 persona en la guild" : `${miembros.length} personas en la guild`)} />
      <div className="cuerpo">
        <Partes de="miembros" actual="/miembros" />
        <Panel titulo={t("La guild")}><LaGuild miembros={miembros} conNotas={permisos.includes("NOTAS")} /></Panel>
      </div>
    </>
  );
}
