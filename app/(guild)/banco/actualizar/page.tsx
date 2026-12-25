import { Planilla } from "@/componentes/banco/planilla";
import { Traer } from "@/componentes/banco/traer";
import { Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { titulo, traductor } from "@/lib/idioma/servidor";
import { exigir } from "@/lib/sesion";
import type { ItemHallado, Pestania } from "@/lib/tipos";

export const generateMetadata = titulo("Actualizar el banco");

export default async function Pagina() {
  const { gm } = await exigir("BANCO");
  const [{ items, miembros }, pestanias, t] = await Promise.all([
    leer<{ items: ItemHallado[]; miembros: { id: number; nombre: string }[] }>("pagina_actualizar"), leer<Pestania[]>("banco_pestanias"), traductor(),
  ]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco/actualizar" />
        <Traer pestanias={pestanias} gm={gm} />
        <Planilla items={items} miembros={miembros} gm={gm} />
      </div>
    </>
  );
}
