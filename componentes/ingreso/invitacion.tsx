"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { abrirCodigo, usarCodigo } from "@/acciones/ingreso";
import { roles } from "@/lib/textos";
import type { CodigoAbierto } from "@/lib/tipos";
import { Clave, ConFallas, Entrada, Opciones, Tilde, useFormulario } from "../campos";
import { Caja, CLAVE_AYUDA, compararClaves } from "./caja";
import { useMandar } from "./mandar";

/** Primero el código, que alcanza para saber de quién es, y recién ahí lo que falta elegir. */
export function Invitacion() {
  const [codigo, setCodigo] = useState("");
  const [abierto, setAbierto] = useState<CodigoAbierto | null>(null);
  const { falla, yendo, mandar } = useMandar();
  const formulario = useFormulario(["codigo"]);

  function abrir(escrito: string) {
    const suyo = /[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/i.exec(escrito)?.[0] ?? escrito.trim();
    setCodigo(suyo);
    mandar(() => abrirCodigo(suyo), setAbierto);
  }

  /* El código puede venir en el link, después del #. Se saca de la dirección, para que no quede a la vista ni en el historial. */
  const leerDireccion = useEffectEvent(() => {
    if (location.hash.length > 1) {
      const escrito = decodeURIComponent(location.hash.slice(1));
      history.replaceState(null, "", location.pathname);
      abrir(escrito);
    }
  });
  useEffect(() => {
    const espera = setTimeout(() => leerDireccion());
    return () => clearTimeout(espera);
  }, []);

  if (abierto) {
    return <Elegir codigo={codigo} datos={abierto} />;
  }
  return (
    <Caja titulo="Tengo un código" lema="Escribí el código que te pasó un officer. No hace falta nada más." boton="Seguir" yendo={yendo} falla={falla}
      alMandar={(evento) => {
        const datos = formulario.leer(evento);
        if (datos) {
          abrir(datos.codigo);
        }
      }}>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Entrada key={codigo} nombre="codigo" etiqueta="Código" defaultValue={codigo} maxLength={400} placeholder="XXXX-XXXX-XXXX" autoCapitalize="characters" spellCheck={false} />
        </div>
      </ConFallas>
    </Caja>
  );
}

function Elegir({ codigo, datos: { nombre, usuario, primera, personajes } }: { codigo: string; datos: CodigoAbierto }) {
  const varios = personajes.length > 1;
  const formulario = useFormulario([...(varios ? ["principal"] : []), ...(primera ? ["usuario"] : []), "clave", "repetida"]);
  const { falla, yendo, mandar } = useMandar();
  const [propuesto, setPropuesto] = useState(usuario);
  const [elegido, setElegido] = useState(usuario);
  const lema = !primera ? `Elegí otra contraseña. Tu usuario es ${usuario}.` : varios ? "Elegí tu main y tu contraseña, y ya estás adentro." : "Elegí tu contraseña y ya estás adentro.";

  /* Con el main cambia el usuario propuesto, si la persona no escribió otro. */
  function proponer(id: string) {
    const suyo = personajes.find((uno) => String(uno.id) === id)!.usuario;
    setPropuesto(suyo);
    setElegido((antes) => (antes === propuesto ? suyo : antes));
  }

  return (
    <Caja segundo titulo={`Hola, ${nombre}`} lema={lema} boton="Entrar" yendo={yendo} falla={falla}
      alMandar={(evento) => {
        const datos = formulario.leer(evento, compararClaves);
        if (datos) {
          mandar(() => usarCodigo({ ...datos, codigo }));
        }
      }}>
      <ConFallas formulario={formulario}>
        <div className="campos">
          {varios && (
            <Opciones nombre="principal" etiqueta="¿Cuál es tu main?" ayuda="Va a ser tu personaje principal, el que ve la guild. Después lo podés cambiar en Mi cuenta."
              opciones={personajes.map((uno) => ({ valor: uno.id, texto: uno.nombre, detalle: `${uno.clase}, ${roles[uno.rol]}`, clase: uno.clase, propio: true }))}
              alElegir={proponer} />
          )}
          {primera && (
            <Entrada nombre="usuario" etiqueta="Tu usuario" value={elegido} onChange={(evento) => setElegido(evento.target.value)} maxLength={30} autoComplete="username"
              autoCapitalize="characters" spellCheck={false} ayuda="Con este entrás las próximas veces. Si preferís otro, cambialo." />
          )}
          <Clave nombre="clave" etiqueta="Contraseña" nueva ayuda={CLAVE_AYUDA} />
          <Clave nombre="repetida" etiqueta="Repetila" nueva />
          <Tilde nombre="recordar" etiqueta="Recordarme en este dispositivo" ayuda="Solo si es tuyo. Se borra al salir." />
        </div>
      </ConFallas>
    </Caja>
  );
}
