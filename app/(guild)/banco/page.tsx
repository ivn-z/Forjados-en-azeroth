import { QueHay } from "@/componentes/banco/que-hay";
import { Panel, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { titulo, traductor } from "@/lib/idioma/servidor";
import type { ItemDelBanco, Pestania } from "@/lib/tipos";

export const generateMetadata = titulo("Banco");

export default async function Pagina() {
  const [items, pestanias, t] = await Promise.all([leer<ItemDelBanco[]>("pagina_banco"), leer<Pestania[]>("banco_pestanias"), traductor()]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco" />
        <Panel titulo={t("Qué hay")}><QueHay items={items} pestanias={pestanias} /></Panel>
      </div>
    </>
  );
}
