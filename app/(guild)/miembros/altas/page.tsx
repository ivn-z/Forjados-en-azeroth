import { rechazarIngreso, reincorporar } from "@/acciones/miembros";
import { BotonAccion } from "@/componentes/accion";
import { Aceptar, DarDeBaja } from "@/componentes/miembros/altas";
import { Invitar } from "@/componentes/miembros/invitar";
import { Cara, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { fecha } from "@/lib/fechas";
import { titulo, traductor } from "@/lib/idioma/servidor";
import { exigir } from "@/lib/sesion";
import { rangos, roles } from "@/lib/textos";
import type { Alta } from "@/lib/tipos";

export const generateMetadata = titulo("Altas y bajas");

export default async function Pagina() {
  const { beta } = await exigir("MIEMBROS");
  const [gente, t] = await Promise.all([leer<Alta[]>("pagina_altas"), traductor()]);
  const de = (situacion: Alta["situacion"]) => gente.filter((uno) => uno.situacion === situacion);
  const [ingresos, activos] = [de("NUEVO"), de("ACTIVO")];
  const bajas = de("INACTIVO").sort((una, otra) => (otra.baja ?? "").localeCompare(una.baja ?? ""));
  return (
    <>
      <Titulo escena="campamento" titulo={t("Miembros")} bajada={t("Quién entra a la guild y quién se va.")} />
      <div className="cuerpo">
        <Partes de="miembros" actual="/miembros/altas" />
        <Panel titulo={t("Pedidos de ingreso")}>
          {ingresos.length === 0 ? <p className="vacio">{t("Nadie está esperando respuesta.")}</p> : (
            <ul className="lista">
              {ingresos.sort((uno, otro) => uno.id - otro.id).map(({ id, nombre, clase, rol, mensaje, discord }) => (
                <Tarjeta key={id} icono={<Cara clase={clase} />} botones={
                  <>
                    <BotonAccion clase="chico" accion={rechazarIngreso.bind(null, id)} pregunta={["¿Rechazar este pedido de ingreso? La persona va a poder pedirlo de nuevo.", "Rechazar"]}>Rechazar</BotonAccion>
                    <Aceptar id={id} nombre={nombre} />
                  </>
                }>
                  <h3 className="nombre" data-clase={clase}>{nombre}</h3>
                  <p>{t(`${clase}, ${roles[rol]}`)}</p>
                  {discord && <p>Discord: {discord}</p>}
                  {mensaje && <p className="dicho">{mensaje}</p>}
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
        <Panel titulo={t("Activos")} botones={<Invitar beta={beta} clase="caliente">Invitar a alguien</Invitar>}>
          <ul className="tarjetas">
            {activos.map((uno) => (
              <Tarjeta key={uno.id} icono={<Cara clase={uno.clase} />} botones={(!uno.ya_entro || uno.rango !== "GM") && (
                <>
                  {!uno.ya_entro && <Invitar beta={beta} clase="chico" conocido={{ id: uno.id, nombre: uno.nombre, detalle: `${uno.clase}, ${roles[uno.rol]}${uno.otros ? `. También juega con ${uno.otros}` : ""}` }}>Invitar</Invitar>}
                  {uno.rango !== "GM" && <DarDeBaja id={uno.id} nombre={uno.nombre} />}
                </>
              )}>
                <h3 className="nombre" data-clase={uno.clase}>{uno.nombre}</h3>
                <p>{t(uno.alta ? `${rangos[uno.rango]}, desde el ${fecha(uno.alta)}` : rangos[uno.rango])}</p>
                {!uno.ya_entro && <p>{t("Todavía no entró a la app.")}</p>}
              </Tarjeta>
            ))}
          </ul>
        </Panel>
        <Panel titulo={t("Bajas")}>
          {bajas.length === 0 ? <p className="vacio">{t("No hay bajas.")}</p> : (
            <ul className="tarjetas">
              {bajas.map(({ id, nombre, clase, baja, motivo }) => (
                <Tarjeta key={id} icono={<Cara clase={clase} />} botones={<BotonAccion clase="chico" accion={reincorporar.bind(null, id)}>Reincorporar</BotonAccion>}>
                  <h3 className="nombre" data-clase={clase}>{nombre}</h3>
                  {baja && <p>{t(`Se fue el ${fecha(baja)}`)}</p>}
                  {motivo && <p>{motivo}</p>}
                </Tarjeta>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
