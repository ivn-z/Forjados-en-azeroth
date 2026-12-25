"use client";

import { crearGm } from "@/acciones/ingreso";
import { Clave, ConFallas, Entrada, OpcionesDeClase, OpcionesDeRol, useFormulario } from "../campos";
import { Caja, CLAVE_AYUDA, compararClaves, USUARIO_AYUDA } from "./caja";
import { useMandar } from "./mandar";

export function PrimerGm() {
  const formulario = useFormulario(["codigo", "personaje", "apellido", "clase", "rol", "usuario", "clave", "repetida"]);
  const { falla, yendo, mandar } = useMandar();
  return (
    <Caja ancha yendo={yendo} falla={falla} titulo="Tu cuenta de GM" lema="Se crea una sola vez. Desde ahí sumás officers y raiders." boton="Crear la cuenta y entrar"
      alMandar={(evento) => {
        const datos = formulario.leer(evento, compararClaves);
        if (datos) {
          mandar(() => crearGm(datos));
        }
      }}>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Entrada nombre="codigo" etiqueta="Código de instalación" maxLength={40} placeholder="XXXX-XXXX-XXXX" autoCapitalize="characters" spellCheck={false}
            ayuda="Lo da la base una sola vez, y vence a los 7 días. Está explicado en docs/DEPLOYMENT.md." />
          <Entrada nombre="personaje" etiqueta="Nombre del personaje" medida="medio" maxLength={40} />
          <Entrada nombre="apellido" etiqueta="Apellido del personaje" medida="medio" maxLength={40} />
          <OpcionesDeClase />
          <OpcionesDeRol />
          <Entrada nombre="usuario" etiqueta="Usuario para entrar" maxLength={30} ayuda={USUARIO_AYUDA} autoComplete="username" autoCapitalize="characters" spellCheck={false} />
          <Clave nombre="clave" etiqueta="Contraseña" medida="medio" nueva ayuda={CLAVE_AYUDA} />
          <Clave nombre="repetida" etiqueta="Repetila" medida="medio" nueva />
        </div>
      </ConFallas>
    </Caja>
  );
}
