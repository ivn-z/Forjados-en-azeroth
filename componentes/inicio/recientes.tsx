import { cuando, hace } from "@/lib/fechas";
import type { GuiaVista } from "@/lib/galletas";
import { nombreEn, type Idioma } from "@/lib/items";
import type { PaginaInicio, Reciente } from "@/lib/tipos";
import { Enlace } from "../enlace";

type Traducir = (texto: string) => string;

/** Un renglón: qué hizo, un dato para ubicarse y a dónde lleva. El ícono es el del juego o uno de los de la app. */
export interface Hecho {
  clave: string;
  cuando: string;
  lleva: string;
  texto: string;
  detalle: string;
  icono?: string | null;
  marca?: { "data-icono"?: string; "data-clase"?: string; "data-calidad"?: string };
}

const RESPONDIO = { VOY: "Te anotaste a", TARDE: "Avisaste que llegás tarde a", DUDA: "Dijiste que no sabés si vas a", NO: "Avisaste que no vas a" };
const MOVIO = { ALTA: "Sumaste a la guild a", BAJA: "Diste de baja a", REINGRESO: "Reincorporaste a" };

export function contar(hecho: Reciente, t: Traducir, idioma: Idioma): Hecho {
  const base = { cuando: hecho.cuando, clave: `${hecho.tipo}-${"id" in hecho ? hecho.id : hecho.cuando}` };
  switch (hecho.tipo) {
    case "RESPUESTA":
      return { ...base, icono: hecho.icono, lleva: `/raid?ver=${hecho.id}`, texto: `${t(RESPONDIO[hecho.respuesta])} ${hecho.raid}`, detalle: t(cuando(hecho.inicio)) };
    case "RESERVAS":
      return { ...base, icono: hecho.icono, lleva: "/softreserve", texto: `${t("Hiciste tus SR de")} ${hecho.raid}`, detalle: t(cuando(hecho.inicio)) };
    case "FUISTE":
      return { ...base, icono: hecho.icono, lleva: "/historial", texto: `${t("Fuiste a")} ${hecho.raid}`, detalle: t(hecho.loot === 0 ? "Esa vez no ganaste loot" : hecho.loot === 1 ? "Ganaste 1 ítem" : `Ganaste ${hecho.loot} ítems`) };
    case "ABRISTE":
      return { ...base, icono: hecho.icono, lleva: `/raid?ver=${hecho.id}`, texto: `${t("Abriste la raid")} ${hecho.raid}`, detalle: t(cuando(hecho.inicio)) };
    case "GRUPOS":
      return { ...base, icono: hecho.icono, lleva: `/raid/grupos?ver=${hecho.id}`, texto: `${t("Publicaste los grupos de")} ${hecho.raid}`, detalle: t(cuando(hecho.inicio)) };
    case "ASISTENCIA":
      return { ...base, icono: hecho.icono, lleva: `/raid/asistencia?ver=${hecho.id}`, texto: `${t("Cargaste quiénes fueron a")} ${hecho.raid}`, detalle: t(cuando(hecho.inicio)) };
    case "PEDIDO":
      return {
        ...base, icono: hecho.icono, marca: { "data-calidad": hecho.calidad }, lleva: "/banco/pedidos", texto: `${t("Pediste")} ${hecho.cantidad} ${nombreEn(idioma, hecho.item, hecho.item_en)}`,
        detalle: t(hecho.estado === "PENDIENTE" ? "Esperando respuesta" : hecho.estado === "ENTREGADO" ? `Te entregaron ${hecho.entregado}` : "Rechazado"),
      };
    case "RESOLVISTE":
      return {
        ...base, icono: hecho.icono, marca: { "data-calidad": hecho.calidad }, lleva: "/banco/movimientos", texto: t(hecho.estado === "ENTREGADO" ? `Le entregaste un pedido a ${hecho.miembro}` : `Rechazaste el pedido de ${hecho.miembro}`),
        detalle: `${hecho.entregado ? `${hecho.entregado} ` : ""}${nombreEn(idioma, hecho.item, hecho.item_en)}`,
      };
    case "BANCO":
      return { ...base, marca: { "data-icono": "actualizar" }, lleva: "/banco/movimientos", texto: t("Actualizaste el banco"), detalle: t(hecho.cuantos === 1 ? "1 ítem" : `${hecho.cuantos} ítems`) };
    case "PERSONAJE":
      return { ...base, marca: { "data-clase": hecho.clase }, lleva: "/cuenta", texto: `${t("Agregaste a")} ${hecho.nombre}`, detalle: t(hecho.clase) };
    case "GENTE":
      return { ...base, marca: { "data-icono": "altas" }, lleva: "/miembros/altas", texto: `${t(MOVIO[hecho.accion])} ${hecho.nombre}`, detalle: t("Altas y bajas") };
  }
}

/** Las guías que miró en este dispositivo, junto con lo demás. */
export function contarGuias(vistas: GuiaVista[], guias: PaginaInicio["guias"], t: Traducir): Hecho[] {
  return vistas.flatMap(({ id, cuando: vista }) => guias.filter((una) => una.id === id).map(({ nombre, seccion, icono }) => ({
    clave: `GUIA-${id}`, cuando: new Date(vista).toISOString(), icono, lleva: `/guias/${id}`, texto: t(`Viste la guía «${nombre}»`), detalle: t(seccion),
  })));
}

/** Lo último que hizo, de lo más nuevo a lo más viejo. Tocar un renglón lleva a eso. */
export function Recientes({ hechos, t }: { hechos: Hecho[]; t: Traducir }) {
  return hechos.length === 0 ? (
    <>
      <p className="vacio">{t("Todavía no hay nada. Cuando te anotes a una raid o pidas algo al banco, lo vas a encontrar acá.")}</p>
      <div className="ver-mas"><Enlace className="boton" href="/banco">{t("Ver qué hay en el banco")}</Enlace></div>
    </>
  ) : (
    <ul className="recientes">
      {hechos.map(({ clave, cuando: fue, lleva, texto, detalle, icono, marca }) => (
        <li key={clave}>
          <Enlace className="reciente" href={lleva}>
            <span className="reciente-icono" {...marca}>{icono && <img src={icono} alt="" width={46} height={46} loading="lazy" />}</span>
            <span><b>{texto}</b><small>{detalle}</small></span>
            <time dateTime={fue}>{t(hace(fue))}</time>
          </Enlace>
        </li>
      ))}
    </ul>
  );
}
