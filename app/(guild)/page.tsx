import { AsistenciaPorTomar, Aviso, Cartel, GruposPorArmar, Hoja, OtraRaid, PorResolver, QuierenEntrar, SinApellido, sinDefinir, SinReservar } from "@/componentes/inicio/hojas";
import { Solicitudes } from "@/componentes/inicio/solicitudes";
import { AlDia } from "@/componentes/raid/al-dia";
import { leFaltan } from "@/componentes/raid/reservas";
import { Reloj } from "@/componentes/reloj";
import { leer } from "@/lib/base";
import { queDiaEs, queHoraEs } from "@/lib/fechas";
import { idiomas, titulo, traductor } from "@/lib/idioma/servidor";
import { repartir } from "@/lib/tablon";
import type { PaginaInicio } from "@/lib/tipos";
import "@/estilos/inicio.css";

export const generateMetadata = titulo("Inicio");

const resumen = (cuantas: number) => (cuantas === 0 ? "No te queda nada pendiente." : cuantas === 1 ? "Te queda 1 cosa pendiente." : `Te quedan ${cuantas} cosas pendientes.`);

export default async function Pagina() {
  const [{ raids, social, avisos, personajes, mios, lectura, guild }, t, { items: idioma }] = await Promise.all([leer<PaginaInicio>("pagina_inicio"), traductor(), idiomas()]);
  const { pedidos, grupos = [], asistencia = [], ingresos = [] } = guild;

  // La próxima que le importa: si ya avisó que no va, la que sigue.
  const proxima = raids.find(({ respuesta }) => respuesta !== "NO") ?? raids[0];
  const sinResponder = social ? [] : raids.filter(sinDefinir);
  const sinReservar = raids.filter(leFaltan);
  const sinApellido = personajes.filter((uno) => uno.falta_apellido);

  // Una hoja por cada cosa que espera algo de quien mira. Las de los officers vienen solo si tiene el permiso.
  const tareas = [
    ...(sinApellido.length > 0 ? [<SinApellido key="apellido" personajes={sinApellido} t={t} />] : []),
    ...avisos.map((aviso) => <Aviso key={`aviso-${aviso.id}`} aviso={aviso} t={t} />),
    ...sinResponder.filter((raid) => raid !== proxima).map((raid) => <OtraRaid key={`raid-${raid.id}`} raid={raid} personajes={personajes} t={t} />),
    ...sinReservar.map((raid) => <SinReservar key={`sr-${raid.id}`} raid={raid} t={t} />),
    ...(pedidos?.cuantos ? [<PorResolver key="pedidos" pedidos={pedidos} idioma={idioma} t={t} />] : []),
    ...grupos.map((uno) => <GruposPorArmar key={`grupos-${uno.id}`} grupos={uno} t={t} />),
    ...asistencia.map((raid) => <AsistenciaPorTomar key={`asistencia-${raid.id}`} raid={raid} t={t} />),
    ...(ingresos.length > 0 ? [<QuierenEntrar key="ingresos" nombres={ingresos} t={t} />] : []),
  ];
  const respuestas = mios.filter(({ estado }) => estado !== "PENDIENTE").length;
  const pendientes = tareas.length + (sinResponder.includes(proxima) ? 1 : 0) + respuestas;

  const hojas = [
    proxima ? <Cartel key="raid" raid={proxima} personajes={personajes} social={social} t={t} /> : (
      <Hoja key="raid" titulo={t("No hay raids abiertas")}><p>{t("Cuando un officer abra una, la vas a ver acá.")}</p></Hoja>
    ),
    ...tareas,
  ];
  // Lo que mide cada una en la computadora, más o menos: alcanza para repartirlas.
  const altos = [proxima ? 530 : 130, ...tareas.map(({ key }) => (key === "pedidos" ? 155 + 77 * pedidos!.primeros.length : key?.startsWith("aviso") ? 150 : 235))];
  const primeras = repartir(altos, 155 + 95 * respuestas + 77 * (mios.length - respuestas));

  return (
    <div className="cuerpo inicio es-campamento">
      <section className="tablon" aria-labelledby="tablon">
        <header className="letrero">
          <h1 id="tablon">{t("Tablón de Novedades")}</h1>
          <p>{t(queDiaEs())}, <Reloj ahora={queHoraEs()} /> {t("en el servidor")}. {t(resumen(pendientes))}</p>
        </header>
        <div className="tablas">
          <ul className="hojas">{hojas.slice(0, primeras)}</ul>
          <ul className="hojas al-lado">
            {hojas.slice(primeras)}
            <Solicitudes pedidos={mios} idioma={idioma} t={t} />
          </ul>
        </div>
      </section>
      <AlDia lectura={lectura} faltan={sinReservar.length} />
    </div>
  );
}
