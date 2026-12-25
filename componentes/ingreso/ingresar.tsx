"use client";

import { ingresar } from "@/acciones/ingreso";
import { useTextos } from "@/lib/idioma/cliente";
import type { InfoDeIngreso } from "@/lib/ingreso";
import { Clave, ConFallas, Entrada, Tilde, useFormulario } from "../campos";
import { Enlace } from "../enlace";
import { Caja } from "./caja";
import { useMandar } from "./mandar";

export function Ingresar({ info, volver }: { info: InfoDeIngreso; volver?: string }) {
  const { t } = useTextos();
  const formulario = useFormulario(["usuario", "clave"]);
  const { falla, yendo, mandar } = useMandar();
  return (
    <Caja titulo="Forjados en Azeroth" lema="Las raids, el banco y el loot de la guild." boton="Entrar" yendo={yendo} falla={falla}
      alMandar={(evento) => {
        const datos = formulario.leer(evento);
        if (datos) {
          mandar(() => ingresar(datos, volver));
        }
      }}
      otras={
        <>
          <Enlace className="boton enlace" href="/pedir-ingreso">{t(info.beta ? "Crear mi cuenta" : "Pedir ingreso a la guild")}</Enlace>
          <Enlace className="boton enlace" href="/invitacion">{t("Tengo un código")}</Enlace>
          {!info.hay_gm && <Enlace className="boton enlace" href="/primer-gm">{t("Crear mi cuenta de GM")}</Enlace>}
        </>
      }>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Entrada nombre="usuario" etiqueta="Usuario" maxLength={100} autoComplete="username" autoCapitalize="characters" spellCheck={false} />
          <Clave nombre="clave" etiqueta="Contraseña" />
          <Tilde nombre="recordar" etiqueta="Recordarme en este dispositivo" ayuda="Solo si es tuyo. Se borra al salir." />
        </div>
      </ConFallas>
    </Caja>
  );
}
