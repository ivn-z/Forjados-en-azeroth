"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { guardarNota, leerNotas } from "@/acciones/miembros";
import { fecha } from "@/lib/fechas";
import { useTextos } from "@/lib/idioma/cliente";
import { rangos, roles } from "@/lib/textos";
import type { Miembro, Nota } from "@/lib/tipos";
import { useAccion } from "../accion";
import { SIN_CONEXION, useAvisos } from "../avisos";
import { Yendo } from "../barra";
import { ConFallas, Entrada, Lista, Parrafo, useFormulario } from "../campos";
import { Cara, Tarjeta } from "../muestras";
import { Ventana } from "../ventana";

const plano = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Quién es quién, con el filtro en el momento. */
export function LaGuild({ miembros, conNotas }: { miembros: Miembro[]; conNotas: boolean }) {
  const { t } = useTextos();
  const [buscar, setBuscar] = useState("");
  const [rol, setRol] = useState("");
  const [notas, setNotas] = useState<Miembro | null>(null);
  const vistos = miembros.filter((uno) => (!rol || uno.rol === rol)
    && plano(`${uno.nombre} ${uno.clase} ${t(uno.clase)} ${uno.otros ?? ""} ${t(rangos[uno.rango])}`).includes(plano(buscar.trim())));
  return (
    <>
      <div className="campos filtros">
        <Entrada nombre="buscar" etiqueta="Buscar" medida="largo" type="search" placeholder="Nombre, clase o alt" value={buscar} onChange={(evento) => setBuscar(evento.target.value)} />
        <Lista nombre="rol" etiqueta="Rol" medida="corto" vacia="Todos" opciones={[["TANQUE", "Tanques"], ["HEALER", "Healers"], ["DPS", "DPS"]]} value={rol} onChange={(evento) => setRol(evento.target.value)} />
      </div>
      {vistos.length === 0 ? <p className="vacio">{t(buscar ? "No hay nadie con eso." : "No hay nadie con ese rol.")}</p> : (
        <ul className="tarjetas">
          {vistos.map((uno) => (
            <Tarjeta key={uno.id} icono={<Cara clase={uno.clase} />} extra={uno.asistencia !== null && <div className="dato"><b>{uno.asistencia}%</b>{t("asistencia")}</div>} botones={
              <>
                {conNotas && <button type="button" className="boton chico" onClick={() => setNotas(uno)}>{t("Notas")}</button>}
                <Link className="boton chico" href={`/historial?de=${uno.id}`}>{t("Historial")}<Yendo /></Link>
              </>
            }>
              <h3 className="nombre" data-clase={uno.clase}>{uno.nombre}</h3>
              <p>{t(`${uno.clase}, ${roles[uno.rol]}, ${rangos[uno.rango]}`)}</p>
              {uno.otros && <p>{t(`También juega con ${uno.otros}`)}</p>}
            </Tarjeta>
          ))}
        </ul>
      )}
      {notas && <Notas miembro={notas} alCerrar={() => setNotas(null)} />}
    </>
  );
}

function Notas({ miembro, alCerrar }: { miembro: Miembro; alCerrar: () => void }) {
  const { t } = useTextos();
  const avisos = useAvisos();
  const [notas, setNotas] = useState<Nota[] | null>(null);
  const [hacer, yendo] = useAccion();
  const formulario = useFormulario(["texto"]);
  useEffect(() => {
    let abierta = true;
    leerNotas(miembro.id).then((suyas) => abierta && setNotas(suyas), () => abierta && avisos.falla(SIN_CONEXION));
    return () => { abierta = false; };
  }, [miembro.id, avisos]);
  return (
    <Ventana titulo="Notas de officers" alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="boton" onClick={alCerrar}>{t("Cerrar")}</button>
          <button type="submit" className="boton caliente" disabled={yendo}>{t("Guardar la nota")}</button>
        </>
      }
      alMandar={(evento) => {
        const datos = formulario.leer(evento);
        if (datos) {
          hacer(() => guardarNota(miembro.id, datos.texto), alCerrar);
        }
      }}>
      <h3 className="pregunta">{miembro.nombre}</h3>
      <ConFallas formulario={formulario}>
        <div className="campos">
          <Parrafo nombre="texto" etiqueta="Nota nueva" rows={4} maxLength={1000} ayuda="La ven solo los officers con permiso para notas." />
        </div>
      </ConFallas>
      {notas?.length === 0 && <p className="vacio">{t("Todavía no hay notas.")}</p>}
      {!!notas?.length && (
        <ul className="lista">
          {notas.map(({ id, texto, autor, fecha: cuando }) => <Tarjeta key={id}><p className="dicho">{texto}</p><small className="suave">{autor}, {fecha(cuando)}</small></Tarjeta>)}
        </ul>
      )}
    </Ventana>
  );
}
