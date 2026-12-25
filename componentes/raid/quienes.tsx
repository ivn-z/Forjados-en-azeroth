import { nombreEn, type Idioma } from "@/lib/items";
import type { PaginaRaid, Rol } from "@/lib/tipos";
import { Casilla, Panel } from "../muestras";

const COLUMNAS: [Rol, string][] = [["TANQUE", "Tanques"], ["HEALER", "Healers"], ["DPS", "DPS"]];

interface Datos {
  anotados: PaginaRaid["anotados"];
  cupos: PaginaRaid["cupos"];
  sr: PaginaRaid["sr"];
  arma: boolean;
  idioma: Idioma;
  t: (texto: string) => string;
}

/** Quiénes van, por rol, y qué reservó cada uno. A quién le falta reservar lo ve quien arma la raid. */
export function Quienes({ anotados, cupos, sr, arma, idioma, t }: Datos) {
  const reservaron = anotados.filter((uno) => uno.sr).length;
  return (
    <Panel titulo={t("Quiénes van")}>
      {sr.leidas && anotados.length > 0 && (
        <p className="suave sobre-el-cuadro">
          {t(`Ya reservaron ${reservaron} de ${anotados.length}.`)}
          {sr.sin_anotarse && sr.sin_anotarse.length > 0 && ` ${t("Están en la lista sin anotarse a la raid:")} ${sr.sin_anotarse.join(", ")}.`}
        </p>
      )}
      <div className="cuadro">
        {COLUMNAS.map(([rol, nombre]) => {
          const suyos = anotados.filter((uno) => uno.rol === rol);
          const cupo = cupos[rol];
          return (
            <section key={rol}>
              <header className="rotulo" data-icono={rol}><h3>{t(nombre)}</h3><span>{cupo === null ? suyos.length : t(`${suyos.length} de ${cupo}`)}</span></header>
              <ul>
                {suyos.map(({ id, nombre: personaje, clase, tarde, sr: items }) => (
                  <li key={id} className="ficha" data-clase={clase}>
                    <span><b>{personaje}</b>{tarde && <small>{t("Llega tarde")}</small>}</span>
                    {items && items.length > 0 && (
                      <div className="sr">
                        {items.map((item) => (
                          <Casilla key={item.id_juego} item={item} idioma={idioma} cantidad={item.cantidad > 1 ? item.cantidad : undefined} nombre={nombreEn(idioma, item.item, item.item_en)} />
                        ))}
                      </div>
                    )}
                    {items?.length === 0 && <small>{t("Ya reservó")}</small>}
                    {!items && sr.leidas && arma && <small>{t("Sin SR")}</small>}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Panel>
  );
}
