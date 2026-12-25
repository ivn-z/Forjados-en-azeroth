"use client";

import { useOptimistic, useState } from "react";
import { bloquear, cambiarPermiso, cambiarRango, conectarDiscord, generarCodigo, probarDiscord, type Invitacion } from "@/acciones/miembros";
import { fecha } from "@/lib/fechas";
import { useTextos } from "@/lib/idioma/cliente";
import { describirCuenta, rangos } from "@/lib/textos";
import type { Cuenta, PaginaCuentas, Rango } from "@/lib/tipos";
import { BotonAccion, Pie, useAccion } from "../accion";
import { ConFallas, Entrada, Lista, useFormulario } from "../campos";
import { Panel, Tarjeta } from "../muestras";
import { Ventana } from "../ventana";
import { MensajeConCodigo } from "./codigo";

type Permisos = NonNullable<PaginaCuentas["permisos"]>;

/** La cuenta de una persona: cómo entra y, para el GM, su rango y qué puede hacer. */
export function AbrirCuenta({ cuenta, permisos, beta }: { cuenta: Cuenta; permisos: Permisos | null; beta: boolean }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [codigo, setCodigo] = useState<Invitacion | null>(null);
  const [rango, setRango] = useState<Rango>(cuenta.rango);
  const esGm = permisos !== null;
  const { estado, cuenta: id } = cuenta;

  function abrir() {
    setCodigo(null);
    setRango(cuenta.rango);
    setAbierta(true);
  }

  return (
    <>
      <button type="button" className="boton chico" onClick={abrir}>{t("Abrir")}</button>
      {abierta && (
        <Ventana titulo="Cuenta" ancho={680} alCerrar={() => setAbierta(false)}>
          <div>
            <h3 className="pregunta">{cuenta.nombre}</h3>
            <p className="suave">{t(describirCuenta(cuenta))}</p>
          </div>
          {codigo && estado !== "BLOQUEADA" && <Panel titulo={t("Código de acceso")}><MensajeConCodigo nombre={cuenta.nombre} datos={codigo} invitacion={estado === "INVITADA"} /></Panel>}
          {id !== null && (
            <Panel titulo={t("Ingreso")} botones={estado === "BLOQUEADA" ? <BotonAccion accion={() => bloquear(id, false)}>Desbloquear la cuenta</BotonAccion> : (
              <>
                <BotonAccion accion={() => generarCodigo(id)} alTerminar={setCodigo}>Generar un código</BotonAccion>
                <BotonAccion clase="peligro" accion={() => bloquear(id, true)} pregunta={["¿Bloquear esta cuenta? No va a poder entrar hasta que la desbloquees.", "Bloquear la cuenta"]}>Bloquear la cuenta</BotonAccion>
              </>
            )}>
              <p className="suave">{t(estado === "ACTIVA" ? "Si olvidó la contraseña, un código nuevo le deja elegir otra." : estado === "INVITADA" ? "Si perdió la invitación, un código nuevo reemplaza al anterior." : "No puede entrar hasta que la desbloquees.")}</p>
            </Panel>
          )}
          {esGm && (
            <Panel titulo={t("Rango")}>
              {cuenta.rango_previo && <p className="suave">{t(`Es officer por la beta: cuando termine vuelve a ser ${rangos[cuenta.rango_previo]}. Para que siga de officer, dejá Officer y tocá «Cambiar el rango».`)}</p>}
              <div className="campos">
                <Lista nombre="rango" etiqueta="Rango" opciones={Object.entries(rangos)} value={rango} onChange={(evento) => setRango(evento.target.value as Rango)} />
              </div>
              <p className="ver-mas"><BotonAccion accion={() => cambiarRango(cuenta.miembro, rango)}>Cambiar el rango</BotonAccion></p>
            </Panel>
          )}
          {esGm && !beta && cuenta.rango === "OFFICER" && (
            <Panel titulo={t("Qué puede hacer")}>
              <ul className="lista">{permisos.map((permiso) => <Llave key={permiso.codigo} permiso={permiso} />)}</ul>
            </Panel>
          )}
        </Ventana>
      )}
    </>
  );
}

function Llave({ permiso }: { permiso: Permisos[number] }) {
  const { t } = useTextos();
  const [tiene, ponerYa] = useOptimistic(permiso.tiene);
  const [hacer] = useAccion();
  return (
    <Tarjeta extra={<button type="button" className="llave" role="switch" aria-checked={tiene} aria-label={t(permiso.nombre)}
      onClick={() => hacer(() => { ponerYa(!tiene); return cambiarPermiso(permiso.cuenta, permiso.codigo, !tiene); })} />}>
      <h3>{t(permiso.nombre)}</h3>
      <p>{t(permiso.descripcion)}</p>
    </Tarjeta>
  );
}

export function Discord({ desde }: { desde: string | null }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["url"]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierta(true)}>Discord</button>
      {abierta && (
        <Ventana titulo="Discord" alCerrar={cerrar} pie={<Pie boton="Guardar" yendo={yendo} alCerrar={cerrar}>{desde && <BotonAccion accion={probarDiscord}>Probar</BotonAccion>}</Pie>}
          alMandar={(evento) => {
            const datos = formulario.leer(evento);
            if (datos) {
              hacer(() => conectarDiscord(datos), cerrar);
            }
          }}>
          <p>{t(desde ? `Conectado desde el ${fecha(desde)}` : "Sin conectar")}</p>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Entrada nombre="url" etiqueta="URL del webhook" type="url" maxLength={300} spellCheck={false}
                ayuda="En Discord: Editar canal, Integraciones, Webhooks, Nuevo webhook, Copiar URL. Con esa URL se puede escribir en el canal, así que no la compartas. Acá no se vuelve a mostrar." />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}
