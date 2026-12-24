"use client";

import { useSyncExternalStore } from "react";
import type { Invitacion } from "@/acciones/miembros";
import { diaYHora } from "@/lib/fechas";
import { useTextos } from "@/lib/idioma/cliente";
import { useAvisos } from "../avisos";

const nunca = () => () => {};

/** El código recién creado, con el mensaje listo para mandar. En el teléfono se comparte con cualquier app. */
export function MensajeConCodigo({ nombre, datos, invitacion }: { nombre: string; datos: Invitacion; invitacion: boolean }) {
  const { t } = useTextos();
  const avisos = useAvisos();
  const comparte = useSyncExternalStore(nunca, () => "share" in navigator, () => false);
  const mensaje = [
    t(invitacion ? `${nombre}, con este link entrás a la app de Forjados en Azeroth. La primera vez elegís tu contraseña:` : `${nombre}, con este link elegís otra contraseña para la app de Forjados en Azeroth:`),
    datos.link,
    t(`Sirve una sola vez, hasta el ${diaYHora(datos.vence_el)}.`),
  ].join("\n");
  const copiar = () => navigator.clipboard.writeText(mensaje).then(() => avisos.listo("Mensaje copiado."), () => avisos.falla("El navegador no dejó copiar. Seleccioná el mensaje y copialo a mano."));
  return (
    <div aria-live="polite">
      {invitacion && <h3 className="pregunta">{t("La invitación está lista")}</h3>}
      <p className="suave">{t("Mandalo solo a esa persona: quien tenga el link entra con su cuenta.")}</p>
      <p className="mensaje">{mensaje}</p>
      <div className="mandar">
        {comparte && <button type="button" className="boton caliente" onClick={() => navigator.share({ text: mensaje }).catch(() => {})}>{t("Compartir")}</button>}
        <button type="button" className={`boton ${comparte ? "" : "caliente"}`} onClick={copiar}>{t("Copiar el mensaje")}</button>
      </div>
      <p className="suave">{t("Si el link no le abre, toca «Tengo un código» en la pantalla de ingreso y escribe solo esto:")}</p>
      <p className="codigo">{datos.codigo}</p>
    </div>
  );
}
