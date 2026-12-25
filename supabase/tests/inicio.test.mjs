import assert from "node:assert/strict";
import { test } from "node:test";
import { enLaBase } from "./util.mjs";

/* La página de inicio: a cada uno lo suyo. */

const inicio = (base, persona) => base.llamar(persona, "pagina_inicio");
const tipos = ({ recientes }) => recientes.map(({ tipo }) => tipo);
/* Con la beta abierta, todo officer puede todo. */
const sinBeta = (base) => base.filas("update seg_parametros set valor = 0 where codigo = 'BETA_ABIERTA'");

async function resolver(base, pedido, officer, estado, entregado, minutos) {
  await base.filas(`update gld_banco_pedidos set estado = $2, entregado = $3, segusu_id = $4, resuelto_el = now() + make_interval(mins => $5) where id = $1`,
    [pedido, estado, entregado, officer.cuenta, minutos]);
}

test("a un raider le llega solo lo suyo, y nada de lo que resuelven los officers", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  const raid = await base.abrirRaid();
  await base.anotar(raid, otro);
  const item = await base.ponerEnBanco(20);
  await base.llamar(otro, "banco_pedir", { p_item: item.id, p_cantidad: 3 });
  const suyo = await inicio(base, raider);
  assert.deepEqual(suyo.guild, {});
  assert.deepEqual(suyo.recientes, []);
  assert.equal(suyo.social, false);
  assert.equal(suyo.pedidos, 0);
  assert.equal(suyo.raids.find(({ id }) => id === raid).respuesta, null);
  assert.ok(!JSON.stringify(suyo).includes(otro.nombre));
  assert.ok(!JSON.stringify(suyo).includes(item.nombre));
}));

test("sin sesión no se puede pedir", enLaBase(async (base) => {
  await base.falla(() => inicio(base, null), "42501");
}));

test("una raid que ya empezó no queda pendiente", enLaBase(async (base) => {
  const raider = await base.crear();
  const raid = await base.abrirRaid();
  await base.filas("update gld_eventos set inicio = now() - interval '1 hour' where id = $1", [raid]);
  assert.ok(!(await inicio(base, raider)).raids.some(({ id }) => id === raid));
}));

test("los SR se marcan hechos, y si cambia de personaje vuelven a faltar", enLaBase(async (base) => {
  const raider = await base.crear();
  const raid = await base.abrirRaid();
  const mia = async () => (await inicio(base, raider)).raids.find(({ id }) => id === raid);
  await base.falla(() => base.llamar(raider, "reservas_hechas", { p_evento: raid }), /Primero anotate/);
  await base.llamar(raider, "raid_responder", { p_evento: raid, p_respuesta: "NO" });
  await base.falla(() => base.llamar(raider, "reservas_hechas", { p_evento: raid }), /Primero anotate/);
  await base.llamar(raider, "raid_responder", { p_evento: raid, p_respuesta: "VOY" });
  assert.equal((await mia()).reservo, false);
  await base.llamar(raider, "reservas_hechas", { p_evento: raid });
  assert.equal((await mia()).reservo, true);
  assert.deepEqual(tipos(await inicio(base, raider)).sort(), ["RESERVAS", "RESPUESTA"]);
  const alt = Number(await base.llamar(raider, "personaje_agregar", { p_nombre: `Alt${raider.nombre}`, p_apellido: null, p_clase: "DRUIDA", p_rol: "HEALER" })
    || await base.valor("select id from gld_personajes where gldmie_id = $1 and es_principal = 'N'", [raider.miembro]));
  await base.llamar(raider, "raid_responder", { p_evento: raid, p_respuesta: "VOY", p_personaje: alt });
  assert.equal((await mia()).reservo, false);
}));

test("nadie marca los SR de otro", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  const raid = await base.abrirRaid();
  await base.anotar(raid, raider);
  await base.falla(() => base.llamar(otro, "reservas_hechas", { p_evento: raid }), /Primero anotate/);
  assert.equal(await base.valor("select count(*)::int from gld_respuestas where gldeve_id = $1 and reservas_el is not null", [raid]), 0);
}));

test("lo último que hizo: de lo más nuevo a lo más viejo, y tres de cada cosa", enLaBase(async (base) => {
  const [raider, officer] = [await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["BANCO"] })];
  const items = [];
  for (let i = 0; i < 5; i += 1) {
    const item = await base.ponerEnBanco(10);
    await base.llamar(raider, "banco_pedir", { p_item: item.id, p_cantidad: i + 1 });
    items.push({ ...item, pedido: Number(await base.valor("select max(id) from gld_banco_pedidos where gldmie_id = $1", [raider.miembro])) });
    await base.filas("update gld_banco_pedidos set date_created = now() - make_interval(hours => $2) where id = $1", [items[i].pedido, 10 - i]);
  }
  // El primero, que era el más viejo, se entrega ahora: vuelve a ser noticia. El último se cancela y ya no interesa.
  await resolver(base, items[0].pedido, officer, "ENTREGADO", 1, 1);
  await base.filas("update gld_banco_pedidos set estado = 'CANCELADO' where id = $1", [items[4].pedido]);
  const { recientes, pedidos } = await inicio(base, raider);
  assert.deepEqual(recientes.map(({ item }) => item), [items[0].nombre, items[3].nombre, items[2].nombre]);
  assert.deepEqual([recientes[0].estado, recientes[0].entregado, recientes[1].estado], ["ENTREGADO", 1, "PENDIENTE"]);
  assert.equal(pedidos, 3);
  // Quien lo entregó lo ve como algo que hizo él.
  const suyas = (await inicio(base, officer)).recientes;
  assert.deepEqual(suyas.map(({ tipo, miembro, item }) => [tipo, miembro, item]), [["RESOLVISTE", raider.nombre, items[0].nombre]]);
}));

test("de las raids que se jugaron, a cuáles fue y cuánto ganó", enLaBase(async (base) => {
  const raider = await base.crear();
  const [fue, falto] = [await base.abrirRaid(), await base.abrirRaid("Hyjal Summit")];
  await base.filas("insert into gld_asistencias (gldeve_id, gldper_id, estado) values ($1, $3, 'PRESENTE'), ($2, $3, 'AUSENTE')", [fue, falto, raider.personaje]);
  const item = await base.ponerEnBanco(1);
  await base.filas("insert into gld_loots (gldeve_id, gldper_id, gldite_id) values ($1, $2, $3)", [fue, raider.personaje, item.id]);
  assert.deepEqual(tipos(await inicio(base, raider)), []);
  await base.filas("update gld_eventos set estado = 'CERRADO', inicio = now() - interval '2 days' where id in ($1, $2)", [fue, falto]);
  const datos = await inicio(base, raider);
  assert.deepEqual(datos.recientes.map(({ tipo, id, loot }) => [tipo, id, loot]), [["FUISTE", fue, 1]]);
  assert.equal(datos.asistencia, 50);
}));

test("cada permiso suma lo suyo, y solo eso", enLaBase(async (base) => {
  await sinBeta(base);
  const raider = await base.crear();
  const raid = await base.abrirRaid();
  await base.anotar(raid, raider);
  await base.filas("update gld_eventos set inicio = now() + interval '2 days' where id = $1", [raid]);
  const jugada = await base.abrirRaid("Onyxia's Lair");
  await base.filas("update gld_eventos set inicio = now() - interval '3 hours' where id = $1", [jugada]);
  const item = await base.ponerEnBanco(9);
  await base.llamar(raider, "banco_pedir", { p_item: item.id, p_cantidad: 4 });
  const nuevo = await base.crear({ situacion: "NUEVO" });

  const ver = async (...permisos) => (await inicio(base, await base.crear({ rango: "OFFICER", permisos }))).guild;
  assert.deepEqual(await ver(), {});
  const banco = await ver("BANCO");
  assert.deepEqual(Object.keys(banco), ["pedidos"]);
  assert.equal(banco.pedidos.cuantos, Number(await base.valor("select count(*) from gld_banco_pedidos where estado = 'PENDIENTE' and situacion = 'ACTIVO'")));
  assert.ok(banco.pedidos.primeros.length <= 3);
  const grupos = await ver("GRUPOS");
  assert.deepEqual(Object.keys(grupos), ["grupos"]);
  assert.deepEqual([grupos.grupos.find(({ id }) => id === raid).sin_ubicar, grupos.grupos.find(({ id }) => id === raid).por_enviar], [1, false]);
  const asistencia = await ver("ASISTENCIA");
  assert.deepEqual(Object.keys(asistencia), ["asistencia"]);
  assert.ok(asistencia.asistencia.some(({ id }) => id === jugada));
  const miembros = await ver("MIEMBROS");
  assert.deepEqual(Object.keys(miembros), ["ingresos"]);
  assert.ok(miembros.ingresos.includes(nuevo.nombre));
  assert.deepEqual(Object.keys(await ver("NOTAS", "CUENTAS")), []);
}));

test("si le sacan el permiso, tampoco ve lo que hizo con él", enLaBase(async (base) => {
  await sinBeta(base);
  const officer = await base.crear({ rango: "OFFICER", permisos: ["GRUPOS"] });
  const cual = await base.valor("select id from gld_raids where nombre = 'Barrow Deeps'");
  await base.llamar(officer, "raid_abrir", { p_raid: Number(cual), p_inicio: new Date(Date.now() + 86400000 * 4).toISOString() });
  assert.deepEqual(tipos(await inicio(base, officer)), ["ABRISTE"]);
  await base.filas("update seg_permisos_usuarios set situacion = 'INACTIVO' where segusu_id = $1", [officer.cuenta]);
  assert.deepEqual(tipos(await inicio(base, officer)), []);
}));

test("a quien es social las raids no le faltan", enLaBase(async (base) => {
  assert.equal((await inicio(base, await base.crear({ rango: "SOCIAL" }))).social, true);
}));

test("en la vista previa, el GM ve el tablón del otro", enLaBase(async (base) => {
  const [gm, raider] = [await base.crear({ rango: "GM" }), await base.crear()];
  const item = await base.ponerEnBanco(5);
  await base.llamar(raider, "banco_pedir", { p_item: item.id, p_cantidad: 2 });
  assert.ok("pedidos" in (await inicio(base, gm)).guild);
  await base.llamar(gm, "ver_como", { p_cuenta: raider.cuenta });
  const visto = await inicio(base, gm);
  assert.deepEqual(visto.guild, {});
  assert.deepEqual(visto.recientes.map(({ item: suyo }) => suyo), [item.nombre]);
}));

test("a las guías que vio les pone el nombre, y las que no existen no vienen", enLaBase(async (base) => {
  const raider = await base.crear();
  assert.deepEqual((await inicio(base, raider)).guias, []);
  const [{ id, nombre, seccion, icono_url: icono }] = await base.filas("select id, nombre, seccion, icono_url from gld_guias where situacion = 'ACTIVO' order by orden limit 1");
  assert.deepEqual((await base.llamar(raider, "pagina_inicio", { p_guias: `{${id},999999999}` })).guias, [{ id: Number(id), nombre, seccion, icono }]);
}));
