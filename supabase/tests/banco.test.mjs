import assert from "node:assert/strict";
import { test } from "node:test";
import { abrir, enLaBase } from "./util.mjs";

test("dos entregas al mismo tiempo no sacan más de lo que hay", async () => {
  const [una, otra] = [await abrir(), await abrir()];
  let persona;
  let item;
  try {
    persona = await una.crear({ rango: "OFFICER", permisos: ["BANCO"] });
    item = await una.ponerEnBanco(5);
    const pedidos = await una.filas("insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad) values ($1, $2, 4), ($1, $2, 4) returning id", [persona.miembro, item.id]);
    const entregar = async (base, pedido) => {
      await base.filas("begin");
      try {
        await base.llamar(persona, "banco_entregar", { p_pedido: pedido.id, p_cantidad: 4 });
        await base.filas("select pg_sleep(0.2)");
        await base.filas("commit");
        return "entregado";
      } catch (error) {
        await base.filas("rollback");
        return error.message;
      }
    };
    const resultados = await Promise.all([entregar(una, pedidos[0]), entregar(otra, pedidos[1])]);
    assert.equal(resultados.filter((uno) => uno === "entregado").length, 1, resultados.join(" / "));
    assert.equal(await una.valor("select cantidad from gld_banco_stocks where gldite_id = $1", [item.id]), 1);
    assert.deepEqual(await una.filas("select tipo, cantidad, quedan from gld_banco_movimientos where gldite_id = $1", [item.id]), [{ tipo: "RETIRO", cantidad: 4, quedan: 1 }]);
  } finally {
    if (item) {
      await una.filas("delete from gld_banco_movimientos where gldite_id = $1", [item.id]);
      await una.filas("delete from gld_banco_pedidos where gldite_id = $1", [item.id]);
      await una.filas("delete from gld_banco_stocks where gldite_id = $1", [item.id]);
      await una.filas("delete from gld_items where id = $1", [item.id]);
    }
    if (persona) {
      await una.filas("delete from seg_auditorias where gldmie_id = $1", [persona.miembro]);
      await una.filas("delete from seg_permisos_usuarios where segusu_id = $1", [persona.cuenta]);
      await una.filas("delete from seg_usuarios where id = $1", [persona.cuenta]);
      await una.filas("delete from auth.users where id = $1", [persona.auth]);
      await una.filas("delete from gld_personajes where gldmie_id = $1", [persona.miembro]);
      await una.filas("delete from gld_miembros where id = $1", [persona.miembro]);
    }
    una.soltar();
    otra.soltar();
  }
});

test("actualizar el banco no pisa lo que otro cambió mientras tanto", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const item = await base.ponerEnBanco(5);
  const cambio = (habia, cantidad) => ({ p_cambios: [{ gldite: item.id, nombre: item.nombre, habia, cantidad }], p_miembro: null });
  assert.equal(await base.llamar(officer, "banco_actualizar", cambio(5, 9)), 1);
  await base.falla(() => base.llamar(officer, "banco_actualizar", cambio(5, 2)), /ahora hay 9/);
  await base.falla(() => base.llamar(officer, "banco_actualizar", cambio(9, -1)), "P0001");
  await base.falla(() => base.llamar(officer, "banco_actualizar", cambio(9, 1.5)), "P0001");
  const [movimiento] = await base.filas("select tipo, cantidad, quedan from gld_banco_movimientos where gldite_id = $1", [item.id]);
  assert.deepEqual(movimiento, { tipo: "AJUSTE", cantidad: 4, quedan: 9 });
}));

test("solo se cancela un pedido propio y pendiente", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  const item = await base.ponerEnBanco(5);
  await base.llamar(raider, "banco_pedir", { p_item: item.id, p_cantidad: 2 });
  const pedido = await base.valor("select id from gld_banco_pedidos where gldmie_id = $1", [raider.miembro]);
  await base.falla(() => base.llamar(otro, "banco_cancelar", { p_pedido: pedido }), "P0001");
  await base.llamar(raider, "banco_cancelar", { p_pedido: pedido });
  await base.falla(() => base.llamar(raider, "banco_cancelar", { p_pedido: pedido }), "P0001");
}));
