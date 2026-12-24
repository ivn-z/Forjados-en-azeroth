import type { Metadata } from "next";
import { Planilla } from "@/componentes/banco/planilla";
import { Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { traductor } from "@/lib/idioma/servidor";
import { exigir } from "@/lib/sesion";
import type { ItemHallado } from "@/lib/tipos";

export const metadata: Metadata = { title: "Actualizar el banco" };

export default async function Pagina() {
  await exigir("BANCO");
  const [{ items, miembros }, t] = await Promise.all([leer<{ items: ItemHallado[]; miembros: { id: number; nombre: string }[] }>("pagina_actualizar"), traductor()]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco/actualizar" />
        <Planilla items={items} miembros={miembros} />
      </div>
    </>
  );
}
