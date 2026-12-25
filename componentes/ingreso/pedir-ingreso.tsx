"use client";

import { registrar } from "@/acciones/ingreso";
import { Clave, ConFallas, Entrada, OpcionesDeClase, OpcionesDeRol, Parrafo, useFormulario } from "../campos";
import { Caja, CLAVE_AYUDA, compararClaves, USUARIO_AYUDA } from "./caja";
import { useMandar } from "./mandar";

export function PedirIngreso({ beta }: { beta: boolean }) {
  const formulario = useFormulario(["personaje", "apellido", "clase", "rol", "usuario", "clave", "repetida"]);
  const { falla, yendo, mandar } = useMandar();
  return (
    <Caja ancha yendo={yendo} falla={falla}
      titulo={beta ? "Crear mi cuenta" : "Pedir ingreso a la guild"}
      lema={beta ? "Estamos en beta: entrás en el momento y como officer, para probar todo." : "Un officer lo ve y te responde. Cuando te acepte, entrás con el usuario que elijas acá."}
      boton={beta ? "Crear la cuenta y entrar" : "Enviar el pedido"}
      alMandar={(evento) => {
        const datos = formulario.leer(evento, compararClaves);
        if (datos) {
          mandar(() => registrar(datos));
        }
      }}>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Entrada nombre="personaje" etiqueta="Nombre del personaje" medida="medio" maxLength={40} />
          <Entrada nombre="apellido" etiqueta="Apellido del personaje" medida="medio" maxLength={40} />
          <OpcionesDeClase />
          <OpcionesDeRol />
          <Entrada nombre="usuario" etiqueta="Usuario para entrar" medida="medio" maxLength={30} ayuda={USUARIO_AYUDA} autoComplete="username" autoCapitalize="characters" spellCheck={false} />
          <Entrada nombre="discord" etiqueta="Tu usuario de Discord" medida="medio" maxLength={60} placeholder="Opcional" />
          <Clave nombre="clave" etiqueta="Contraseña" medida="medio" nueva ayuda={CLAVE_AYUDA} />
          <Clave nombre="repetida" etiqueta="Repetila" medida="medio" nueva />
          {!beta && <Parrafo nombre="mensaje" etiqueta="Mensaje para los officers" maxLength={400} rows={3} placeholder="Opcional" />}
        </div>
      </ConFallas>
    </Caja>
  );
}
