import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Yendo } from "@/componentes/barra";
import { Panel, Titulo } from "@/componentes/muestras";
import { leer } from "@/lib/base";
import { traductor } from "@/lib/idioma/servidor";
import type { Guia } from "@/lib/tipos";

export const metadata: Metadata = { title: "Guía" };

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
      <Titulo escena="guarida" titulo={t(guia.nombre)} bajada={t(guia.seccion)}>
        {anterior && <Link className="boton" href={`/guias/${anterior.id}`}>{t("Anterior")}<Yendo /></Link>}
        {siguiente && <Link className="boton" href={`/guias/${siguiente.id}`}>{t("Siguiente")}<Yendo /></Link>}
        <Link className="boton" href="/guias">{t("Todas las guías")}<Yendo /></Link>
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
