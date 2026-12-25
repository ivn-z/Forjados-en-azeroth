import assert from "node:assert/strict";
import { test } from "node:test";
import { enLaBase, inventarNombre } from "./util.mjs";

/* Lo que devuelve la consulta de docs/MIGRACION_DATOS.md, en chico. */
function exportado() {
  const [main, alt, baja, usuario] = [inventarNombre(), inventarNombre(), inventarNombre(), inventarNombre().toUpperCase()];
  const comun = { SITUACION: "ACTIVO", DATE_CREATED: "2026-11-01T15:30:00", CREATED_BY: usuario };
  const pocion = { ITEM: `Poción ${main}`, ITEM_EN: `Potion ${main}`, ID_JUEGO: null, TIPO_ITEM: "CONSUMIBLES", CALIDAD: "COMUN", ICONO_URL: "https://wow.zamimg.com/images/wow/icons/large/inv_potion_76.jpg" };
  return {
    nombres: { main, alt, baja, usuario },
    datos: {
      miembros: [
        { ID: 5, NOMBRE: main, RANGO: "RAIDER", RANGO_PREVIO: null, FECHA_ALTA: "2026-10-05T00:00:00", ...comun },
        { ID: 6, NOMBRE: baja, RANGO: "RAIDER", FECHA_ALTA: "2026-10-05T00:00:00", FECHA_BAJA: "2026-11-20T00:00:00", MOTIVO_BAJA: "Se mudó", ...comun, SITUACION: "INACTIVO" },
        { ID: 7, NOMBRE: "Anulado", RANGO: "RAIDER", ...comun, SITUACION: "ANULADO" },
      ],
      personajes: [
        { ID: 50, GLDMIE_ID: 5, NOMBRE: main, APELLIDO: null, CLASE: "MAGO", ROL: "DPS", ES_PRINCIPAL: "S", ...comun },
        { ID: 51, GLDMIE_ID: 5, NOMBRE: alt, APELLIDO: "Segundo", CLASE: "PALADIN", ROL: "HEALER", ES_PRINCIPAL: "N", ...comun },
        { ID: 52, GLDMIE_ID: 6, NOMBRE: baja, APELLIDO: null, CLASE: "DRUIDA", ROL: "TANQUE", ES_PRINCIPAL: "S", ...comun },
      ],
      usuarios: [{ ID: 500, GLDMIE_ID: 5, USUARIO: usuario, ULTIMO_INGRESO: "2026-12-01T01:00:00", ...comun }],
      permisos: [{ SEGUSU_ID: 500, PERMISO: "BANCO", SITUACION: "ACTIVO" }],
      eventos: [{ ID: 70, RAID: "Barrow Deeps", INICIO: "2026-11-10T21:00:00", CORES: 1, ESTADO: "CERRADO", PUBLICADO_EL: "2026-11-09T12:00:00", ENVIADO_EL: null, ...comun }],
      cores: [{ GLDEVE_ID: 70, CORE: 1, SOFTRES_URL: null, JEFES_MUERTOS: 6, LOG_URL: "https://www.warcraftlogs.com/reports/abc", ...comun }],
      respuestas: [{ GLDEVE_ID: 70, GLDPER_ID: 50, RESPUESTA: "VOY", COMENTARIO: "ok", ...comun }],
      grupos: [
        { GLDEVE_ID: 70, GLDPER_ID: 50, VERSION: "PUBLICADO", GRUPO: 1, POSICION: 2, ...comun },
        { GLDEVE_ID: 70, GLDPER_ID: 50, VERSION: "BORRADOR", GRUPO: 2, POSICION: 1, ...comun, SITUACION: "ANULADO" },
      ],
      asistencias: [{ GLDEVE_ID: 70, GLDPER_ID: 50, ESTADO: "PRESENTE", CORE: 1, ...comun }],
      loots: [{ ID: 80, GLDEVE_ID: 70, GLDPER_ID: 50, JEFE: "Chillhowl", ...pocion, ...comun }],
      pedidos: [{ ID: 90, GLDMIE_ID: 5, SEGUSU_ID: 500, CANTIDAD: 3, ESTADO: "ENTREGADO", ENTREGADO: 2, MOTIVO: null, RESUELTO_EL: "2026-11-12T10:00:00", ...pocion, ...comun }],
      stocks: [{ ID: 95, CANTIDAD: 8, ...pocion, ...comun }],
      movimientos: [
        { ID: 96, GLDMIE_ID: 5, GLDBPE_ID: null, TIPO: "DEPOSITO", CANTIDAD: 10, QUEDAN: 10, ...pocion, ...comun },
        { ID: 97, GLDMIE_ID: 5, GLDBPE_ID: 90, TIPO: "RETIRO", CANTIDAD: 2, QUEDAN: 8, ...pocion, ...comun },
      ],
      notas: [{ ID: 98, GLDMIE_ID: 5, TEXTO: "Muy puntual", ...comun }],
      auditorias: [{ ID: 99, GLDMIE_ID: 5, ACCION: "RANGO_CAMBIADO", DETALLE: "RAIDER", ...comun }],
    },
  };
}

const importar = (base, datos) => base.valor("select app.importar($1::jsonb)", [JSON.stringify(datos)]);

test("trae todo con sus relaciones y sus fechas, y repetirlo no duplica nada", enLaBase(async (base) => {
  const { nombres, datos } = exportado();
  const primera = await importar(base, datos);
  assert.deepEqual(Object.fromEntries(Object.entries(primera).map(([tabla, { nuevas }]) => [tabla, nuevas])), {
    gld_miembros: 2, gld_personajes: 3, seg_usuarios: 1, gld_eventos: 1, gld_loots: 1, gld_banco_pedidos: 1, gld_banco_stocks: 1, gld_banco_movimientos: 2, gld_notas: 1, seg_auditorias: 1,
  });
  const contar = () => base.filas(`select (select count(*)::int from gld_miembros) as miembros, (select count(*)::int from gld_personajes) as personajes,
    (select count(*)::int from gld_respuestas) as respuestas, (select count(*)::int from gld_grupos) as grupos, (select count(*)::int from gld_asistencias) as asistencias,
    (select count(*)::int from gld_loots) as loots, (select count(*)::int from gld_banco_movimientos) as movimientos, (select count(*)::int from gld_items) as items`);
  const antes = await contar();
  const segunda = await importar(base, datos);
  assert.ok(Object.values(segunda).every(({ nuevas }) => nuevas === 0));
  assert.deepEqual(await contar(), antes);

  // El inicio de la raid era hora de Argentina; las demás fechas, del servidor.
  const [raid] = await base.filas("select inicio, publicado_el, date_created, created_by from gld_eventos where id = (select id_nuevo from app.migracion_ids where tabla = 'gld_eventos' and id_anterior = 70)");
  assert.equal(raid.inicio.toISOString(), "2026-11-11T00:00:00.000Z");
  assert.equal(raid.publicado_el.toISOString(), "2026-11-09T12:00:00.000Z");
  assert.equal(raid.date_created.toISOString(), "2026-11-01T15:30:00.000Z");
  assert.equal(raid.created_by, nombres.usuario);
  assert.equal(await base.valor("select max(fecha_alta)::text from gld_miembros where nombre = $1", [nombres.main]), "2026-10-05");

  // Lo que ve la gente es lo mismo que en la app anterior.
  const gm = await base.crear({ rango: "GM" });
  const miembro = await base.valor("select id from gld_miembros where nombre = $1", [nombres.main]);
  const historial = await base.llamar(gm, "pagina_historial", { p_miembro: miembro });
  assert.deepEqual(historial.asistencia, { raids: 1, asistidas: 1, porcentaje: 100 });
  assert.deepEqual([historial.loot.length, historial.loot[0].jefe, historial.raids[0].jefes_muertos], [1, "Chillhowl", 6]);
}));

test("las contraseñas no viajan: cada uno entra con un código y sigue con su usuario", enLaBase(async (base) => {
  const { nombres, datos } = exportado();
  await importar(base, datos);
  const gm = await base.crear({ rango: "GM" });
  const cuenta = (await base.llamar(gm, "pagina_cuentas")).cuentas.find(({ nombre }) => nombre === nombres.main);
  assert.deepEqual([cuenta.estado, cuenta.usuario], ["INVITADA", nombres.usuario]);
  assert.equal(await base.llamar(null, "ingresar", { p_usuario: nombres.usuario, p_clave: "cualquiera-123" }), null);
  const { codigo } = await base.llamar(gm, "miembro_invitar", { p_personajes: [], p_miembro: cuenta.miembro });
  const abierto = await base.llamar(null, "codigo_abrir", { p_codigo: codigo });
  assert.equal(abierto.personajes.length, 2);
  await base.llamar(null, "codigo_usar", { p_codigo: codigo, p_nueva: "una-clave-nueva-1", p_personaje: abierto.personajes[0].id, p_usuario: nombres.usuario });
  assert.ok(await base.llamar(null, "ingresar", { p_usuario: nombres.usuario, p_clave: "una-clave-nueva-1" }));
}));

test("quien ya se registró acá con el mismo personaje es la misma persona", enLaBase(async (base) => {
  const { nombres, datos } = exportado();
  const [ya] = await base.filas("select app.segusu_crear_persona('GM', 'ACTIVO', $1, 'una-clave-propia-1', $2, null, 'MAGO', 'DPS') as id", [nombres.usuario, nombres.main]);
  await importar(base, datos);
  assert.equal(await base.valor("select id_nuevo from app.migracion_ids where tabla = 'gld_miembros' and id_anterior = 5"), ya.id);
  assert.deepEqual(await base.filas("select rango from gld_miembros where nombre = $1", [nombres.main]), [{ rango: "GM" }]);
  assert.equal(await base.valor("select count(*)::int from seg_usuarios where gldmie_id = $1", [ya.id]), 1);
  assert.ok(await base.llamar(null, "ingresar", { p_usuario: nombres.usuario, p_clave: "una-clave-propia-1" }));
  // El alt que solo estaba en la app anterior se suma, y el main sigue siendo uno solo.
  assert.deepEqual(await base.filas("select nombre, es_principal from gld_personajes where gldmie_id = $1 order by es_principal desc", [ya.id]), [{ nombre: nombres.main, es_principal: "S" }, { nombre: nombres.alt, es_principal: "N" }]);
}));

test("lo que ya se contó en el banco nuevo no se pisa", enLaBase(async (base) => {
  const { datos } = exportado();
  const item = await base.valor("select app.gldite_obtener_id($1, null, 'CONSUMIBLES', 'COMUN')", [datos.stocks[0].ITEM]);
  await base.filas("insert into gld_banco_stocks (gldite_id, cantidad) values ($1, 3)", [item]);
  await importar(base, datos);
  assert.equal(await base.valor("select cantidad from gld_banco_stocks where gldite_id = $1", [item]), 3);
  assert.equal(await base.valor("select count(*)::int from gld_banco_movimientos where gldite_id = $1", [item]), 0);
}));

test("el catálogo se carga y se actualiza sin duplicar", enLaBase(async (base) => {
  const catalogo = { iconos: ["inv_potion_76", "inv_sword_39"], items: [[990001, "Poción de prueba", "Test Potion", 1, 0, 1], [990002, "Espada de prueba", "Test Sword", 5, 2, 2]] };
  const cargar = () => base.valor("select app.gldite_cargar($1::jsonb)", [JSON.stringify(catalogo)]);
  assert.equal(await cargar(), 2);
  assert.equal(await cargar(), 0);
  catalogo.items[0][1] = "Poción cambiada";
  assert.equal(await cargar(), 1);
  assert.deepEqual(await base.filas("select nombre, calidad, tipo, icono_url from gld_items where id_juego = 990002"), [{ nombre: "Espada de prueba", calidad: "LEGENDARIO", tipo: "EQUIPO", icono_url: "https://wow.zamimg.com/images/wow/icons/large/inv_sword_39.jpg" }]);
}));

test("un ítem que se llama igual en los dos idiomas tiene los dos nombres", enLaBase(async (base) => {
  // El archivo del catálogo deja vacío el inglés cuando es igual al español.
  await base.valor("select app.gldite_cargar($1::jsonb)", [JSON.stringify({ iconos: ["inv_belt_11"], items: [[990003, "Rotmender's Sash", "", 3, 2, 1]] })]);
  assert.equal(await base.valor("select nombre_en from gld_items where id_juego = 990003"), "Rotmender's Sash");
  await base.falla(() => base.filas("update gld_items set nombre_en = '' where id_juego = 990003"), "23514");
}));
