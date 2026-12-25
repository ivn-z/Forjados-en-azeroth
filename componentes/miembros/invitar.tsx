"use client";

import { useRef, useState } from "react";
import { invitar, type Invitacion, type PersonajeNuevo } from "@/acciones/miembros";
import { useTextos } from "@/lib/idioma/cliente";
import { nombreDeClase, nombrePropio, rangosDeIngreso, roles } from "@/lib/textos";
import type { Rango, Rol } from "@/lib/tipos";
import { useAccion } from "../accion";
import { Apellido, ConFallas, Entrada, Lista, OpcionesDeClase, OpcionesDeRol, useFormulario, type Valores } from "../campos";
import { Cara } from "../muestras";
import { Ventana } from "../ventana";
import { MensajeConCodigo } from "./codigo";

/** Alguien que ya está en la guild y todavía no entró a la app. */
export interface Conocido {
  id: number;
  nombre: string;
  detalle: string;
}

interface Datos {
  beta: boolean;
  conocido?: Conocido;
  clase?: string;
  children: string;
}

/** Se cargan los personajes de la persona y sale un código para que entre. Ella elige cuál es su main. */
export function Invitar({ beta, conocido, clase = "", children }: Datos) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className={`boton ${clase}`} onClick={() => setAbierta(true)}>{t(children)}</button>
      {abierta && <VentanaDeInvitar beta={beta} conocido={conocido} alCerrar={() => setAbierta(false)} />}
    </>
  );
}

function VentanaDeInvitar({ beta, conocido, alCerrar }: { beta: boolean; conocido?: Conocido; alCerrar: () => void }) {
  const { t } = useTextos();
  const [sumados, setSumados] = useState<PersonajeNuevo[]>([]);
  const [rango, setRango] = useState<Rango>("RAIDER");
  const [creada, setCreada] = useState<Invitacion | null>(null);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["personaje", "clase", "rol", ...(beta ? [] : ["apellido"])]);
  const crear = useRef(false);

  const armar = (datos: Valores): PersonajeNuevo => ({ nombre: nombrePropio(datos.personaje), apellido: nombrePropio(datos.apellido), clase: datos.clase, rol: datos.rol as Rol });

  function mandar(evento: React.FormEvent<HTMLFormElement>) {
    const escrito = new FormData(evento.currentTarget);
    const vacio = !["personaje", "apellido", "clase", "rol"].some((nombre) => String(escrito.get(nombre) ?? "").trim());
    let todos = sumados;
    // Si ya hay a quién invitar, el formulario vacío no molesta.
    if (!(crear.current && vacio && (conocido || sumados.length))) {
      const datos = formulario.leer(evento);
      if (!datos) {
        return;
      }
      todos = [...sumados, armar(datos)];
      setSumados(todos);
    }
    if (crear.current) {
      hacer(() => invitar(todos, conocido ? null : rango, conocido?.id ?? null), setCreada);
    }
  }

  if (creada) {
    return (
      <Ventana titulo="Invitar" ancho={700} alCerrar={alCerrar} pie={<button type="button" className="boton" onClick={alCerrar}>{t("Listo")}</button>}>
        <MensajeConCodigo invitacion datos={creada} nombre={conocido?.nombre ?? sumados[0].nombre} />
      </Ventana>
    );
  }
  return (
    <Ventana titulo="Invitar" ancho={700} alCerrar={alCerrar} alMandar={mandar} pie={
      <>
        <button type="button" className="boton" onClick={alCerrar}>{t("Cancelar")}</button>
        <button type="submit" className="boton caliente" disabled={yendo} onClick={() => { crear.current = true; }}>{t("Crear la invitación")}</button>
      </>
    }>
      {conocido && <div><h3 className="pregunta">{conocido.nombre}</h3><p className="suave">{t(conocido.detalle)}</p></div>}
      <p className="suave">{t(conocido ? "Si juega con alguno más, agregalo acá. Al entrar con el código, elige cuál es su main." : "Cargá todos sus personajes. Al entrar con el código, elige cuál es su main.")}</p>
      {sumados.length > 0 && (
        <div className="sumados">
          {sumados.map((uno, indice) => (
            <div key={`${uno.nombre} ${uno.apellido}`} className="sumado" data-clase={nombreDeClase(uno.clase)}>
              <Cara clase={nombreDeClase(uno.clase)} />
              <div><b className="nombre">{uno.nombre} {uno.apellido || "Forever"}</b><small>{t(`${nombreDeClase(uno.clase)}, ${roles[uno.rol]}`)}</small></div>
              <button type="button" className="boton chico" onClick={() => setSumados(sumados.toSpliced(indice, 1))}>{t("Quitar")}</button>
            </div>
          ))}
        </div>
      )}
      <ConFallas formulario={formulario}>
        <div className="campos" key={sumados.length}>
          <Entrada nombre="personaje" etiqueta="Nombre del personaje" medida="medio" maxLength={40} />
          <Apellido beta={beta} />
          <OpcionesDeClase />
          <OpcionesDeRol />
        </div>
      </ConFallas>
      <p><button type="submit" className="boton sumar" onClick={() => { crear.current = false; }}>{t("Agregar otro personaje")}</button></p>
      {!conocido && (
        <div className="campos">
          <Lista nombre="rango" etiqueta="Con qué rango entra" opciones={rangosDeIngreso} value={rango} onChange={(evento) => setRango(evento.target.value as Rango)} />
        </div>
      )}
    </Ventana>
  );
}
