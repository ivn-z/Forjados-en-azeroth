import { cambiarBeta, verComo } from "@/acciones/miembros";
import { BotonAccion } from "@/componentes/accion";
import { AbrirCuenta, Discord } from "@/componentes/miembros/cuentas";
import { Invitar } from "@/componentes/miembros/invitar";
import { Cara, Panel, Tarjeta, Titulo } from "@/componentes/muestras";
import { Partes } from "@/componentes/partes";
import { leer } from "@/lib/base";
import { titulo, traductor } from "@/lib/idioma/servidor";
import { exigir } from "@/lib/sesion";
import { describirCuenta, rangos } from "@/lib/textos";
import type { Cuenta, PaginaCuentas } from "@/lib/tipos";

export const generateMetadata = titulo("Cuentas y permisos");

function puede({ rango, permisos }: Cuenta, beta: boolean): string | null {
  if (rango === "GM") {
    return "Puede todo";
  }
  if (rango !== "OFFICER") {
    return null;
  }
  return beta ? "Puede todo mientras dure la beta" : `Puede: ${permisos ?? "nada todavía"}`;
}

export default async function Pagina() {
  await exigir("CUENTAS");
  const [{ beta, cuentas, permisos, discord }, t] = await Promise.all([leer<PaginaCuentas>("pagina_cuentas"), traductor()]);
  const esGm = permisos !== null;
  return (
    <>
      <Titulo escena="campamento" titulo={t("Miembros")} bajada={t("Quién entra y qué puede hacer.")} />
      <div className="cuerpo">
        <Partes de="miembros" actual="/miembros/cuentas" />
        {beta && esGm && (
          <Panel titulo={t("Beta abierta")}>
            <p className="suave">{t("Quien se registra entra en el momento, como officer y con todos los permisos. Cuando la termines, cada uno vuelve al rango que tenía, los pedidos de ingreso esperan respuesta otra vez y el apellido es obligatorio.")}</p>
            <p className="ver-mas"><BotonAccion accion={cambiarBeta.bind(null, false)}
              pregunta={["¿Terminar la beta? Los que son officers por la beta vuelven al rango que tenían, y quien se registre va a esperar a que lo acepten.", "Terminar la beta"]}>Terminar la beta</BotonAccion></p>
          </Panel>
        )}
        <Panel titulo={t("Cuentas y permisos")} botones={esGm && (
          <>
            {!beta && <BotonAccion accion={cambiarBeta.bind(null, true)}
              pregunta={["¿Abrir la beta? Todos los que tienen cuenta pasan a ser officers, y quien se registre entra en el momento.", "Abrir la beta"]}>Abrir la beta</BotonAccion>}
            <Discord desde={discord} />
          </>
        )}>
          <ul className="tarjetas">
            {cuentas.map((cuenta) => {
              const alcance = puede(cuenta, beta);
              return (
                <Tarjeta key={cuenta.miembro} icono={<Cara clase={cuenta.clase} />} botones={
                  <>
                    {(cuenta.estado === "SIN_CUENTA" || cuenta.estado === "INVITADA") && <Invitar beta={beta} clase="chico" conocido={{ id: cuenta.miembro, nombre: cuenta.nombre, detalle: describirCuenta(cuenta) }}>Invitar</Invitar>}
                    {esGm && !cuenta.soy_yo && cuenta.cuenta && (cuenta.estado === "ACTIVA" || cuenta.estado === "INVITADA") && <BotonAccion clase="chico" accion={verComo.bind(null, cuenta.cuenta)}>Ver como</BotonAccion>}
                    {(cuenta.estado !== "SIN_CUENTA" || esGm) && <AbrirCuenta cuenta={cuenta} beta={beta} permisos={permisos?.filter((permiso) => permiso.cuenta === cuenta.cuenta) ?? null} />}
                  </>
                }>
                  <h3 className="nombre" data-clase={cuenta.clase}>{cuenta.nombre}</h3>
                  <p>{t(cuenta.rango_previo ? "Officer por la beta" : rangos[cuenta.rango])}</p>
                  <p>{t(describirCuenta(cuenta))}</p>
                  {alcance && <p>{t(alcance)}</p>}
                </Tarjeta>
              );
            })}
          </ul>
        </Panel>
      </div>
    </>
  );
}
