"use client";

import { useId, useOptimistic, useState } from "react";
import { cargarLoot, guardarResultado, importarAsistencia, tomarAsistencia } from "@/acciones/raid";
import { useTextos } from "@/lib/idioma/cliente";
import { nombreEn } from "@/lib/items";
import { opcionesDeAsistencia } from "@/lib/textos";
import type { EstadoAsistencia, ItemHallado, PaginaAsistencia } from "@/lib/tipos";
import { Pie, useAccion } from "../accion";
import { Buscador } from "../banco/buscador";
import { ConFallas, Entrada, Lista, Parrafo, useFormulario } from "../campos";
import { Ventana } from "../ventana";

/** Vino, tarde, banca o faltó. Se guarda al tocarlo. */
export function Estados({ evento, personaje, estado }: { evento: number; personaje: number; estado: EstadoAsistencia | null }) {
  const { t } = useTextos();
  const [puesto, ponerYa] = useOptimistic(estado);
  const [hacer] = useAccion();
  return (
    <div className="estados" role="group" aria-label={t("Asistencia")}>
      {opcionesDeAsistencia.map(([valor, texto]) => (
        <button key={valor} type="button" aria-pressed={puesto === valor}
          onClick={() => hacer(() => { ponerYa(valor); return tomarAsistencia(evento, personaje, valor); })}>{t(texto)}</button>
      ))}
    </div>
  );
}

export function PegarNombres({ evento }: { evento: number }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["nombres"]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierta(true)}>{t("Pegar los nombres")}</button>
      {abierta && (
        <Ventana titulo="Pegar los nombres" alCerrar={cerrar} pie={<Pie boton="Cargar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(mandado) => {
            const datos = formulario.leer(mandado);
            if (datos) {
              hacer(() => importarAsistencia(evento, datos.nombres), cerrar);
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Parrafo nombre="nombres" etiqueta="Quiénes estuvieron" rows={10} maxLength={4000} ayuda="Uno por renglón o separados por comas, como los copia un addon. Los demás quedan ausentes o en banca." />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}

export function CargarLoot({ evento, planilla }: { evento: number; planilla: PaginaAsistencia["planilla"] }) {
  const { t, items: idioma } = useTextos();
  const id = useId();
  const [abierta, setAbierta] = useState(false);
  const [texto, setTexto] = useState("");
  const [item, setItem] = useState<ItemHallado | null>(null);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["item", "personaje"]);
  const cerrar = () => setAbierta(false);

  function abrir() {
    setTexto("");
    setItem(null);
    setAbierta(true);
  }

  return (
    <>
      <button type="button" className="boton caliente" onClick={abrir}>{t("Cargar loot")}</button>
      {abierta && (
        <Ventana titulo="Cargar loot" ancho={640} desplegada alCerrar={cerrar} pie={<Pie boton="Cargar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(mandado) => {
            const datos = formulario.leer(mandado);
            if (datos) {
              hacer(() => cargarLoot(evento, datos, item), cerrar);
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <div className="campo">
                <label htmlFor={id}>{t("Ítem")}</label>
                <Buscador id={id} nombre="item" texto={texto} invalido={!!formulario.fallas.item} descrito={formulario.fallas.item ? `${id}-falla` : undefined}
                  alEscribir={(escrito) => { setTexto(escrito); setItem(null); formulario.quitar("item"); }}
                  alElegir={(elegido) => { setItem(elegido); setTexto(nombreEn(idioma, elegido.nombre, elegido.nombre_en)); formulario.quitar("item"); }} />
                {formulario.fallas.item && <p className="falla" id={`${id}-falla`}>{t("Falta completar: Ítem.")}</p>}
              </div>
              <Lista nombre="personaje" etiqueta="Quién lo ganó" vacia="Elegí a alguien" nombres
                opciones={planilla.filter(({ estado }) => estado !== "AUSENTE").map((uno): [number, string] => [uno.id, uno.nombre]).sort(([, uno], [, otro]) => uno.localeCompare(otro))} />
              <Entrada nombre="jefe" etiqueta="Jefe" maxLength={60} placeholder="Opcional" />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}

export function CargarResultado({ evento, resultado }: { evento: number; resultado: PaginaAsistencia["resultados"][number] }) {
  const { t } = useTextos();
  const [abierta, setAbierta] = useState(false);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["jefes"]);
  const cerrar = () => setAbierta(false);
  return (
    <>
      <button type="button" className="boton chico" onClick={() => setAbierta(true)}>{t("Cargar")}</button>
      {abierta && (
        <Ventana titulo="Resultado" ancho={560} alCerrar={cerrar} pie={<Pie boton="Guardar" yendo={yendo} alCerrar={cerrar} />}
          alMandar={(mandado) => {
            const datos = formulario.leer(mandado);
            if (datos) {
              hacer(() => guardarResultado(evento, resultado.core, datos), cerrar);
            }
          }}>
          <ConFallas formulario={formulario}>
            <div className="campos">
              <Entrada nombre="jefes" etiqueta="Jefes muertos" type="number" inputMode="numeric" min={0} max={resultado.jefes} defaultValue={resultado.jefes_muertos ?? ""} />
              <Entrada nombre="log" etiqueta="Link del log" type="url" maxLength={300} defaultValue={resultado.log ?? ""} ayuda="De warcraftlogs.com. Lo ven todos los que fueron." />
            </div>
          </ConFallas>
        </Ventana>
      )}
    </>
  );
}
