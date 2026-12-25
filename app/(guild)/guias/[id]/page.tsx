import { notFound } from "next/navigation";
import { Enlace } from "@/componentes/enlace";
import { Panel, Titulo } from "@/componentes/muestras";
import { RecordarGuia } from "@/componentes/recordar-guia";
import { leer } from "@/lib/base";
import { titulo, traductor } from "@/lib/idioma/servidor";
import type { Guia } from "@/lib/tipos";

export const generateMetadata = titulo("Guía");

export default async function Pagina({ params }: PageProps<"/guias/[id]">) {
  const { id } = await params;
  const [guias, t] = await Promise.all([leer<Guia[]>("pagina_guias"), traductor()]);
  const guia = guias.find((una) => String(una.id) === id);
  if (!guia) {
    notFound();
  }
  const suyas = guias.filter(({ seccion }) => seccion === guia.seccion);
  const lugar = suyas.indexOf(guia);
  const [anterior, siguiente] = [suyas[lugar - 1], suyas[lugar + 1]];
  return (
    <>
      <RecordarGuia id={guia.id} />
      <Titulo escena="guarida" titulo={t(guia.nombre)} bajada={t(guia.seccion)}>
        {anterior && <Enlace className="boton" href={`/guias/${anterior.id}`}>{t("Anterior")}</Enlace>}
        {siguiente && <Enlace className="boton" href={`/guias/${siguiente.id}`}>{t("Siguiente")}</Enlace>}
        <Enlace className="boton" href="/guias">{t("Todas las guías")}</Enlace>
      </Titulo>
      <div className="cuerpo">
        <Panel>
          <iframe className="visor" src={guia.url} title={guia.nombre} allow="fullscreen" loading="lazy" referrerPolicy="no-referrer" />
          <p className="credito">{t("Esta guía es de")} <a href={guia.url} target="_blank" rel="noopener">wowfguides.com</a> {t("y se ve desde su sitio. Si no carga, abrila desde ese link.")}</p>
        </Panel>
      </div>
    </>
  );
}
