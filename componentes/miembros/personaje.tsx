"use client";

import { useState } from "react";
import { cambiarClave, guardarPersonaje } from "@/acciones/cuenta";
import { useTextos } from "@/lib/idioma/cliente";
import type { Idioma } from "@/lib/items";
import type { Personaje } from "@/lib/tipos";
import { Pie, useAccion } from "../accion";
import { Clave, ConFallas, Entrada, Lista, OpcionesDeClase, OpcionesDeRol, useFormulario } from "../campos";
import { useIdioma } from "../idioma";
import { compararClaves } from "../ingreso/caja";
import { Ventana } from "../ventana";

/** Sin personaje, agrega uno. */
export function EditarPersonaje({ personaje }: { personaje?: Personaje }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["nombre", "clase", "rol"]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className={`boton ${personaje ? "chico" : "caliente"}`} onClick={() => setAbierta(true)}>{t(personaje ? "Editar" : "Agregar un personaje")}</button>
      {abierta && (
        <Ventana titulo="Personaje" ancho={700} alCerrar={cerrar} pie={<Pie boton="Guardar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(evento) => {
            const datos = formulario.leer(evento);
            if (datos) {
              hacer(() => guardarPersonaje(personaje?.id ?? null, datos), cerrar);
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Entrada nombre="nombre" etiqueta="Nombre" medida="medio" maxLength={40} defaultValue={personaje?.nombre} />
              <Entrada nombre="apellido" etiqueta="Apellido" medida="medio" maxLength={40} placeholder="Opcional" defaultValue={personaje?.apellido ?? ""} />
              <OpcionesDeClase elegida={personaje?.clase_codigo} />
              <OpcionesDeRol elegida={personaje?.rol} />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}

export function CambiarClave() {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["actual", "clave", "repetida"]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierta(true)}>{t("Cambiar la contraseña")}</button>
      {abierta && (
        <Ventana titulo="Cambiar la contraseña" ancho={520} alCerrar={cerrar} pie={<Pie boton="Cambiar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(evento) => {
            const datos = formulario.leer(evento, compararClaves);
            if (datos) {
              hacer(() => cambiarClave(datos), cerrar);
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Clave nombre="actual" etiqueta="Contraseña actual" />
              <Clave nombre="clave" etiqueta="Contraseña nueva" nueva ayuda="Diez caracteres o más." />
              <Clave nombre="repetida" etiqueta="Repetila" nueva />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}

export function ElegirIdiomas() {
  const { idioma, items } = useTextos();
  const elegir = useIdioma();
  const opciones: [string, string][] = [["es", "En español"], ["en", "En inglés"]];
  return (
    <div className="campos">
      <Lista nombre="pagina" etiqueta="Página" medida="medio" opciones={opciones} value={idioma} onChange={(evento) => elegir.pagina(evento.target.value as Idioma)} />
      <Lista nombre="items" etiqueta="Ítems" medida="medio" opciones={opciones} value={items} onChange={(evento) => elegir.items(evento.target.value as Idioma)} />
    </div>
  );
}
