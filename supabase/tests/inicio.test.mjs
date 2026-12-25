import assert from "node:assert/strict";
import { test } from "node:test";
import { APELLIDO, enLaBase } from "./util.mjs";

/* La página de inicio: a cada uno lo suyo. */

const inicio = (base, persona) => base.llamar(persona, "pagina_inicio");
/* Con la beta abierta, todo officer puede todo. */
const sinBeta = (base) => base.filas("update seg_parametros set valor = 0 where codigo = 'BETA_ABIERTA'");

/** Hace un pedido y devuelve su número. */
async function pedir(base, persona, item, cantidad) {
  await base.llamar(persona, "banco_pedir", { p_item: item.id, p_cantidad: cantidad });
  return Number(await base.valor("select max(id) from gld_banco_pedidos where gldmie_id = $1", [persona.miembro]));
}

test("a un raider le llega solo lo suyo, y nada de lo que resuelven los officers", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  const raid = await base.abrirRaid();
  await base.anotar(raid, otro);
  const item = await base.ponerEnBanco(20);
  await base.llamar(otro, "banco_pedir", { p_item: item.id, p_cantidad: 3 });
  const suyo = await inicio(base, raider);
  assert.deepEqual(suyo.guild, {});
  assert.equal(suyo.social, false);
  assert.deepEqual(suyo.mios, []);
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
  const alt = Number(await base.llamar(raider, "personaje_agregar", { p_nombre: `Alt${raider.nombre}`, p_apellido: APELLIDO, p_clase: "DRUIDA", p_rol: "HEALER" })
    || await base.valor("select id from gld_personajes where gldmie_id = $1 and es_principal = 'N'", [raider.miembro]));
  await base.llamar(raider, "raid_responder", { p_evento: raid, p_respuesta: "VOY", p_personaje: alt });
  assert.equal((await mia()).reservo, false);
}));

test("la raid que se mira trae sus listas de SoftReserve, y si quien mira ya hizo sus SR", enLaBase(async (base) => {
  const [raider, officer] = [await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["GRUPOS"] })];
  const [raid, otra] = [await base.abrirRaid(), await base.abrirRaid("Hyjal Summit")];
  await base.filas("update gld_eventos set cores = 2 where id = $1", [raid]);
  await base.filas("insert into gld_eventos_cores (gldeve_id, core) values ($1, 2)", [raid]);
  const pagina = (persona, evento) => base.llamar(persona, "pagina_raid", { p_evento: evento });
  const [{ id: coreA }] = (await pagina(officer, raid)).reservas;
  await base.falla(() => base.llamar(raider, "reservas_guardar", { p_core: coreA, p_url: "https://softres.it/raid/Prueba1" }), /No tenés permiso/);
  await base.llamar(officer, "reservas_guardar", { p_core: coreA, p_url: "https://softres.it/raid/Prueba1" });
  assert.deepEqual((await pagina(raider, raid)).reservas.map(({ nombre, softres }) => [nombre, softres]),
    [["Barrow Deeps, core A", "https://softres.it/raid/Prueba1"], ["Barrow Deeps, core B", null]]);
  assert.deepEqual((await pagina(raider, otra)).reservas.map(({ nombre, softres }) => [nombre, softres]), [["Hyjal Summit", null]]);

  await base.anotar(raid, raider);
  const mia = async (persona) => (await pagina(persona, raid)).raids.find(({ id }) => id === raid);
  assert.equal((await mia(raider)).reservo, false);
  await base.llamar(raider, "reservas_hechas", { p_evento: raid });
  assert.equal((await mia(raider)).reservo, true);
  assert.equal((await mia(officer)).reservo, false);
}));

test("nadie marca los SR de otro", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  const raid = await base.abrirRaid();
  await base.anotar(raid, raider);
  await base.falla(() => base.llamar(otro, "reservas_hechas", { p_evento: raid }), /Primero anotate/);
  assert.equal(await base.valor("select count(*)::int from gld_respuestas where gldeve_id = $1 and reservas_el is not null", [raid]), 0);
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
  assert.deepEqual(visto.mios.map(({ item: suyo }) => suyo), [item.nombre]);
}));

test("de sus pedidos, los que esperan y las respuestas que todavía no vio", enLaBase(async (base) => {
  const [raider, officer] = [await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["BANCO"] })];
  const items = [];
  for (let i = 0; i < 5; i += 1) {
    items.push(await base.ponerEnBanco(10));
  }
  const [entregado, rechazado, espera, cancelado] = [await pedir(base, raider, items[0], 4), await pedir(base, raider, items[1], 2), await pedir(base, raider, items[2], 1), await pedir(base, raider, items[3], 1)];
  await pedir(base, officer, items[4], 1);
  await base.llamar(officer, "banco_entregar", { p_pedido: entregado, p_cantidad: 3 });
  await base.llamar(officer, "banco_rechazar", { p_pedido: rechazado, p_motivo: "Queda para la raid" });
  await base.llamar(raider, "banco_cancelar", { p_pedido: cancelado });
  // En una transacción todo pasa a la misma hora: se corre una para que haya un orden.
  await base.filas("update gld_banco_pedidos set resuelto_el = now() - interval '1 hour' where id = $1", [entregado]);

  const { mios } = await inicio(base, raider);
  assert.deepEqual(mios.map(({ id, estado, cantidad, entregado: cuantos, motivo, resuelto_por: quien }) => [id, estado, cantidad, cuantos, motivo, quien]), [
    [rechazado, "RECHAZADO", 2, null, "Queda para la raid", officer.nombre],
    [entregado, "ENTREGADO", 4, 3, null, officer.nombre],
    [espera, "PENDIENTE", 1, null, null, null],
  ]);
  assert.deepEqual(mios.map(({ item }) => item), [items[1].nombre, items[0].nombre, items[2].nombre]);

  // Uno solo, y después el resto. Los que esperan siguen, y en Mis pedidos no falta ninguno.
  await base.llamar(raider, "pedidos_vistos", { p_pedido: rechazado });
  assert.deepEqual((await inicio(base, raider)).mios.map(({ id }) => id), [entregado, espera]);
  await base.llamar(raider, "pedidos_vistos");
  assert.deepEqual((await inicio(base, raider)).mios.map(({ id }) => id), [espera]);
  const todos = await base.llamar(raider, "pagina_pedidos");
  assert.deepEqual(todos.map(({ id, visto_el: visto }) => [id, visto !== null]), [[espera, false], [cancelado, false], [rechazado, true], [entregado, true]]);

  // Los del officer son los suyos, no los que resuelve.
  assert.deepEqual((await inicio(base, officer)).mios.map(({ item }) => item), [items[4].nombre]);
}));

test("nadie marca como visto lo de otro, ni lo que todavía no tiene respuesta", enLaBase(async (base) => {
  const [raider, otro, gm] = [await base.crear(), await base.crear(), await base.crear({ rango: "GM" })];
  const item = await base.ponerEnBanco(10);
  const [resuelto, espera] = [await pedir(base, raider, item, 1), await pedir(base, raider, item, 2)];
  await base.llamar(gm, "banco_rechazar", { p_pedido: resuelto, p_motivo: null });
  const vistos = () => base.valor("select count(*)::int from gld_banco_pedidos where gldmie_id = $1 and visto_el is not null", [raider.miembro]);
  await base.llamar(otro, "pedidos_vistos", { p_pedido: resuelto });
  await base.llamar(gm, "pedidos_vistos");
  await base.llamar(raider, "pedidos_vistos", { p_pedido: espera });
  assert.equal(await vistos(), 0);
  // Mirando como el otro, el GM tampoco.
  await base.llamar(gm, "ver_como", { p_cuenta: raider.cuenta });
  assert.equal((await inicio(base, gm)).mios.length, 2);
  await base.falla(() => base.llamar(gm, "pedidos_vistos"), /vista previa/i);
  assert.equal(await vistos(), 0);
}));
