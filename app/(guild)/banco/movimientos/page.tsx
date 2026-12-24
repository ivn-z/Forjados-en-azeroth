import type { Metadata } from "next";
import { Movimientos } from "@/componentes/banco/movimientos";
import { Panel, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { traductor } from "@/lib/idioma/servidor";
import type { Movimiento } from "@/lib/tipos";

export const metadata: Metadata = { title: "Movimientos del banco" };

export default async function Pagina() {
  const [primeros, t] = await Promise.all([leer<Movimiento[]>("pagina_movimientos"), traductor()]);
  return (
    <>
      <Titulo escena="boveda" titulo={t("Banco")} bajada={t("Lo que guarda la guild. Si necesitás algo, pedilo.")} />
      <div className="cuerpo">
        <Partes de="banco" actual="/banco/movimientos" />
        <Panel titulo={t("Movimientos")}><Movimientos primeros={primeros} /></Panel>
      </div>
    </>
  );
}
