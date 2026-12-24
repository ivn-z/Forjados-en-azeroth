import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Yendo } from "@/componentes/barra";
import { Panel, Titulo } from "@/componentes/muestras";
import { leer } from "@/lib/base";
import { traductor } from "@/lib/idioma/servidor";
import type { Guia } from "@/lib/tipos";

export const metadata: Metadata = { title: "Guías" };

const minutos = (segundos: number) => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;

export default async function Pagina() {
  const [guias, t] = await Promise.all([leer<Guia[]>("pagina_guias"), traductor()]);
  const secciones = [...new Set(guias.map(({ seccion }) => seccion))];
  return (
    <>
      <Titulo escena="guarida" titulo={t("Guías")} bajada={t("Cómo es cada jefe, en video y con el mapa de la raid. Son de wowfguides.com.")} />
      <div className="cuerpo">
        <Panel>
          {guias.length === 0 ? <p className="vacio">{t("Todavía no hay guías.")}</p> : (
            <div className="indice">
              {secciones.map((seccion) => (
                <Fragment key={seccion}>
                  <h2>{t(seccion)}</h2>
                  {guias.filter((guia) => guia.seccion === seccion).map(({ id, nombre, duracion, icono }) => (
                    <Link key={id} className="pieza" href={`/guias/${id}`}>
                      <span className="pieza-icono"><img src={icono} alt="" width={60} height={60} loading="lazy" /></span><b>{t(nombre)}</b><small>{duracion ? minutos(duracion) : t("dónde está cada jefe")}</small><Yendo />
                    </Link>
                  ))}
                </Fragment>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
