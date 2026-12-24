import type { Metadata } from "next";
import { QueHay } from "@/componentes/banco/que-hay";
import { Panel, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { traductor } from "@/lib/idioma/servidor";
import type { ItemDelBanco } from "@/lib/tipos";

export const metadata: Metadata = { title: "Banco" };

export default async function Pagina() {
  const [items, t] = await Promise.all([leer<ItemDelBanco[]>("pagina_banco"), traductor()]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco" />
        <Panel titulo={t("Qué hay")}><QueHay items={items} /></Panel>
      </div>
    </>
  );
}
