import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { test } from "node:test";
import { enLaBase } from "./util.mjs";

const HORA = Math.floor(Date.now() / 1000) - 3600;

/** Lo que escribe el addon. Cada pestaña es [nombre, [[número, cantidad], ...]]; con null en lugar de la lista, no se leyó. */
function captura(pestanias, { hora = HORA, items = {}, ...otros } = {}) {
  return {
    esquema: 1, version: "1.0.0", hermandad: "Forjados en Azeroth", reino: "", personaje: "Dromek", hora, total: pestanias.length,
    pestanias: pestanias.map(([nombre, casillas, suya = hora], indice) => ({
      n: indice + 1, nombre, ...(casillas && { hora: suya, casillas: casillas.map(([id, cantidad], lugar) => [lugar + 1, id, cantidad]) }),
    })),
    items, ...otros,
  };
}

/** Un ítem del juego que está en el catálogo y, si se pide, en el banco. */
async function item(base, cantidad = 0) {
  const numero = 900000000 + randomInt(90000000);
  const id = Number(await base.valor("select app.gldite_obtener_id($1, $2, 'MATERIALES', 'RARO')", [`Ítem ${numero}`, numero]));
  if (cantidad) {
    await base.filas("insert into gld_banco_stocks (gldite_id, cantidad) values ($1, $2)", [id, cantidad]);
  }
  return { id, numero, hay: async () => (await base.valor("select cantidad from gld_banco_stocks where gldite_id = $1", [id])) ?? 0 };
}

const revisar = (base, persona, cual) => base.llamar(persona, "banco_captura_revisar", { p_captura: cual });

async function importar(base, persona, cual, otros = {}) {
  const { vista } = await revisar(base, persona, cual);
  return base.llamar(persona, "banco_captura_importar", { p_captura: cual, p_vista: vista, ...otros });
}

test("con todas las pestañas leídas, el banco queda igual al del juego", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const [baja, nuevo, seFue] = [await item(base, 20), await item(base), await item(base, 5)];
  const suya = captura([["Pociones", [[baja.numero, 5], [baja.numero, 3]]], ["Materiales", [[nuevo.numero, 10]]]]);

  const revision = await revisar(base, officer, suya);
  assert.equal(revision.completa, true);
  assert.equal(revision.nuestra, true);
  assert.deepEqual(revision.cambios.map(({ id, habia, cantidad, dudoso }) => [id, habia, cantidad, dudoso]).sort((a, b) => a[0] - b[0]),
    [[baja.id, 20, 8, false], [nuevo.id, 0, 10, false], [seFue.id, 5, 0, false]].sort((a, b) => a[0] - b[0]));
  assert.equal(await baja.hay(), 20, "revisar no cambia nada");

  assert.equal(await importar(base, officer, suya), 3);
  assert.deepEqual([await baja.hay(), await nuevo.hay(), await seFue.hay()], [8, 10, 0]);
  assert.deepEqual(await base.filas("select tipo, cantidad, quedan, gldmie_id::integer from gld_banco_movimientos where gldite_id = $1", [baja.id]),
    [{ tipo: "AJUSTE", cantidad: -12, quedan: 8, gldmie_id: officer.miembro }]);

  const pestanias = await base.llamar(officer, "banco_pestanias");
  assert.deepEqual(pestanias.map(({ numero, nombre, personaje, items }) => [numero, nombre, personaje, items]),
    [[1, "Pociones", "Dromek", { [baja.id]: 8 }], [2, "Materiales", "Dromek", { [nuevo.id]: 10 }]]);
  assert.equal(new Date(pestanias[0].leida_el).getTime(), HORA * 1000);
}));

test("si falta leer una pestaña, lo que no está en las leídas no se toca", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const [enLasDos, deLaOtra] = [await item(base, 20), await item(base, 7)];
  const primera = captura([["Pociones", [[enLasDos.numero, 5]]], ["Officers", null]]);
  const revision = await revisar(base, officer, primera);
  assert.equal(revision.completa, false);
  // Los 15 que faltan pueden estar en la que no se leyó: lo decide quien importa.
  assert.deepEqual(revision.cambios.map(({ id, habia, cantidad, dudoso }) => [id, habia, cantidad, dudoso]), [[enLasDos.id, 20, 5, true]]);
  assert.equal(await importar(base, officer, primera, { p_dejar: [enLasDos.id] }), 0);
  assert.deepEqual([await enLasDos.hay(), await deLaOtra.hay()], [20, 7]);
  const [captada] = await base.filas("select pestanias, leidas from gld_banco_capturas order by id desc limit 1");
  assert.deepEqual(captada, { pestanias: 2, leidas: 1 });

  // Al leer la que faltaba, el banco ya es el del juego.
  assert.equal(await importar(base, officer, captura([["Pociones", null], ["Officers", [[enLasDos.numero, 4]]]])), 2);
  assert.deepEqual([await enLasDos.hay(), await deLaOtra.hay()], [9, 0]);
}));

test("cada pestaña guarda su última lectura, y lo viejo no pisa lo nuevo", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const [uno, dos] = [await item(base), await item(base)];
  const primera = captura([["A", [[uno.numero, 5]]], ["B", [[dos.numero, 5]]]]);
  await importar(base, officer, primera);
  await base.falla(() => importar(base, officer, primera), /nada más nuevo/);
  await base.falla(() => importar(base, officer, captura([["A", [[uno.numero, 1]]], ["B", []]], { hora: HORA - 60 })), /nada más nuevo/);
  // La primera se volvió a leer; la segunda viene con lo que el addon tenía de antes.
  const segunda = captura([["A", [[uno.numero, 2]], HORA + 60], ["B", [[dos.numero, 99]], HORA - 60]]);
  assert.deepEqual((await revisar(base, officer, segunda)).pestanias.map(({ nueva }) => nueva), [true, false]);
  assert.equal(await importar(base, officer, segunda), 1);
  assert.deepEqual([await uno.hay(), await dos.hay()], [2, 5]);
  assert.equal(await base.valor("select count(*)::integer from gld_banco_casillas"), 2);
}));

test("los ítems que no estaban en el catálogo entran con lo que se sabe de ellos", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const [deWowhead, delJuego, sinNombre] = [1, 2, 3].map((lugar) => 990000000 + lugar);
  const aMano = await base.ponerEnBanco(3);
  const suya = captura([["A", [[deWowhead, 1], [delJuego, 2], [sinNombre, 3], [999999, 4]]]], {
    items: { [deWowhead]: ["Lo que dice el juego", 2, 134830], [delJuego]: ["Solo del juego", 4, 134830], 999999: [aMano.nombre, 3, 1] },
  });
  const nuevos = [{ idJuego: deWowhead, nombre: "De Wowhead", ingles: "From Wowhead", calidad: "RARO", tipo: "EQUIPO", icono: "inv_misc_gem_01" }];
  assert.equal(await importar(base, officer, suya, { p_nuevos: nuevos }), 4);
  assert.deepEqual(await base.filas("select nombre, nombre_en, calidad, tipo, icono_url is not null as icono from gld_items where id_juego between 990000001 and 990000003 order by id_juego"), [
    // La calidad es la del juego, aunque Wowhead diga otra.
    { nombre: "De Wowhead", nombre_en: "From Wowhead", calidad: "POCO_COMUN", tipo: "EQUIPO", icono: true },
    { nombre: "Solo del juego", nombre_en: null, calidad: "EPICO", tipo: "OTROS", icono: false },
    { nombre: `Ítem ${sinNombre}`, nombre_en: null, calidad: "COMUN", tipo: "OTROS", icono: false },
  ]);
  // El que se había cargado a mano se reconoce por el nombre y queda con su número.
  assert.deepEqual(await base.filas("select gldite.id_juego, gldbst.cantidad from gld_items gldite join gld_banco_stocks gldbst on gldbst.gldite_id = gldite.id where gldite.id = $1", [aMano.id]), [{ id_juego: 999999, cantidad: 4 }]);
}));

test("solo importa quien maneja el banco", enLaBase(async (base) => {
  await base.filas("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  const [gm, raider, sinPermiso] = [await base.crear({ rango: "GM" }), await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["GRUPOS"] })];
  const suya = captura([["A", []]]);
  for (const persona of [raider, sinPermiso]) {
    await base.falla(() => revisar(base, persona, suya), "42501");
    await base.falla(() => base.llamar(persona, "banco_captura_importar", { p_captura: suya, p_vista: "" }), /No tenés permiso/);
  }
  await base.falla(() => revisar(base, null, suya), "42501");
  await base.falla(() => base.llamar(null, "banco_captura_importar", { p_captura: suya, p_vista: "" }), "42501");
  // Mirando como otro tampoco, aunque sea el GM.
  const { vista } = await revisar(base, gm, suya);
  await base.llamar(gm, "ver_como", { p_cuenta: raider.cuenta });
  await base.falla(() => base.llamar(gm, "banco_captura_importar", { p_captura: suya, p_vista: vista }), "P0001");
}));

test("la de otra guild la acepta solo el GM, y desde ahí ese nombre vale", enLaBase(async (base) => {
  const [gm, officer] = [await base.crear({ rango: "GM" }), await base.crear({ rango: "OFFICER", permisos: ["BANCO"] })];
  const ajena = (hora) => captura([["A", []]], { hora, hermandad: "Forjados" });
  assert.equal((await revisar(base, officer, ajena(HORA))).nuestra, false);
  assert.equal((await revisar(base, officer, captura([["A", []]], { hermandad: " forjádos EN azeroth " }))).nuestra, true);
  await base.falla(() => importar(base, officer, ajena(HORA)), /otra guild/);
  await base.falla(() => importar(base, officer, ajena(HORA), { p_otra_guild: true }), /otra guild/);
  await base.falla(() => importar(base, gm, ajena(HORA)), /otra guild/);
  await importar(base, gm, ajena(HORA), { p_otra_guild: true });
  assert.equal(await importar(base, officer, ajena(HORA + 1)), 0);
}));

test("lo que no tiene forma de captura no entra", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const sana = () => captura([["A", [[1, 1]]], ["B", null]]);
  const con = (cambiar) => { const suya = sana(); cambiar(suya); return suya; };
  await revisar(base, officer, sana());
  for (const mala of [null, [], {}, { esquema: "1" }]) {
    await base.falla(() => revisar(base, officer, mala), /no es una captura/);
  }
  await base.falla(() => revisar(base, officer, con((una) => { una.esquema = 2; })), /otra versión/);
  for (const romper of [
    (una) => { una.hermandad = " "; }, (una) => { delete una.personaje; }, (una) => { una.items = []; }, (una) => { delete una.items; },
    (una) => { una.total = 3; }, (una) => { una.total = 9; }, (una) => { una.total = "muchas"; }, (una) => { una.pestanias = {}; }, (una) => { una.pestanias = []; una.total = 0; },
    (una) => { una.pestanias[1].n = 1; }, (una) => { una.pestanias[1].n = 5; }, (una) => { una.pestanias[0].hora = HORA + 90000; }, (una) => { una.pestanias[0].hora = -1; },
    (una) => { una.pestanias[0].hora = "ayer"; }, (una) => { delete una.pestanias[0].casillas; }, (una) => { una.pestanias[0].casillas = "todo"; },
    (una) => { una.pestanias[0].casillas = [[99, 1, 1]]; }, (una) => { una.pestanias[0].casillas = [[0, 1, 1]]; }, (una) => { una.pestanias[0].casillas = [[1, 1, 1], [1, 2, 1]]; },
    (una) => { una.pestanias[0].casillas = [[1, 1, 0]]; }, (una) => { una.pestanias[0].casillas = [[1, 1, 1.5]]; }, (una) => { una.pestanias[0].casillas = [[1, 1, 2000000]]; },
    (una) => { una.pestanias[0].casillas = [[1, -1, 1]]; }, (una) => { una.pestanias[0].casillas = [[1, 1]]; }, (una) => { una.pestanias[0].casillas = [1]; }, (una) => { una.pestanias[0].casillas = [["1; drop", 1, 1]]; },
    (una) => { una.relleno = "x".repeat(300000); },
  ]) {
    await base.falla(() => revisar(base, officer, con(romper)), /incompleta o dañada/);
    await base.falla(() => base.llamar(officer, "banco_captura_importar", { p_captura: con(romper), p_vista: "" }), /incompleta o dañada/);
  }
}));

test("si el banco cambió desde que se revisó, avisa en lugar de importar", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const raider = await base.crear();
  const suyo = await item(base, 10);
  const suya = captura([["A", [[suyo.numero, 10]]]]);
  const { vista, cambios, movidos } = await revisar(base, officer, suya);
  assert.deepEqual([cambios, movidos], [[], 0]);
  await base.llamar(raider, "banco_pedir", { p_item: suyo.id, p_cantidad: 4 });
  await base.llamar(officer, "banco_entregar", { p_pedido: await base.valor("select id from gld_banco_pedidos where gldmie_id = $1", [raider.miembro]) });
  await base.falla(() => base.llamar(officer, "banco_captura_importar", { p_captura: suya, p_vista: vista }), /cambió el banco/);
  // La entrega fue después de leerlo: al revisarla de nuevo lo dice.
  const otra = await revisar(base, officer, suya);
  assert.deepEqual([otra.cambios.map(({ habia, cantidad }) => [habia, cantidad]), otra.movidos], [[[6, 10]], 1]);
}));

test("las pestañas las ve la guild, las capturas nadie, y no las escribe nadie por fuera", enLaBase(async (base) => {
  const [officer, raider] = [await base.crear({ rango: "OFFICER", permisos: ["BANCO"] }), await base.crear()];
  const suyo = await item(base);
  await importar(base, officer, captura([["A", [[suyo.numero, 3]]]]));
  assert.equal((await base.llamar(raider, "banco_pestanias")).length, 1);
  assert.equal((await base.como(raider, () => base.filas("select cantidad from public.gld_banco_casillas"))).length, 1);
  await base.falla(() => base.como(officer, () => base.filas("select id from public.gld_banco_capturas")), "42501");
  await base.falla(() => base.como(officer, () => base.filas("update public.gld_banco_casillas set cantidad = 1")), "42501");
  await base.falla(() => base.como(officer, () => base.filas("insert into public.gld_banco_pestanias (numero) values (5)")), "42501");
  await base.falla(() => base.como(null, () => base.filas("select cantidad from public.gld_banco_casillas")), "42501");
  await base.filas("update gld_miembros set situacion = 'INACTIVO', fecha_baja = current_date where id = $1", [raider.miembro]);
  assert.equal((await base.como(raider, () => base.filas("select cantidad from public.gld_banco_casillas"))).length, 0);
}));

test("el color de cada ítem queda como lo muestra el juego", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  // En el catálogo todos son raros. El último no está en ninguna casilla.
  const [epico, igual, sinCargar, raro, ajeno] = [await item(base), await item(base), await item(base), await item(base), await item(base)];
  const calidad = ({ id }) => base.valor("select calidad from gld_items where id = $1", [id]);
  const leida = captura([["Pociones", [[epico.numero, 1], [igual.numero, 1], [sinCargar.numero, 1], [raro.numero, 1]]]], {
    items: { [epico.numero]: ["Uno", 4, 1], [igual.numero]: ["Otro", 3, 1], [sinCargar.numero]: ["", 1, 1], [raro.numero]: ["Con otra calidad", 9, 1], [ajeno.numero]: ["De más", 0, 1] },
  });
  const revision = await revisar(base, officer, leida);
  const vista = (cual) => revision.cambios.find(({ id }) => id === cual.id).calidad;
  assert.deepEqual([vista(epico), vista(igual), vista(sinCargar), vista(raro)], ["EPICO", "RARO", "RARO", "RARO"]);
  assert.equal(await calidad(epico), "RARO"); // revisar no guarda nada
  await importar(base, officer, leida);
  assert.deepEqual(await Promise.all([epico, igual, sinCargar, raro, ajeno].map(calidad)), ["EPICO", "RARO", "RARO", "RARO", "RARO"]);
}));

test("un banco lleno se revisa y se importa rápido", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["BANCO"] });
  const lleno = (hora, suma) => captura(Array.from({ length: 8 }, (_, pestania) => [`P${pestania}`, Array.from({ length: 98 }, (_, lugar) => [910000000 + pestania * 40 + (lugar % 40), 20 + suma])]), { hora });
  const antes = performance.now();
  assert.equal(await importar(base, officer, lleno(HORA, 0)), 320);
  assert.equal(await importar(base, officer, lleno(HORA + 1, 1)), 320);
  assert.equal(await base.valor("select count(*)::integer from gld_banco_casillas"), 784);
  assert.ok(performance.now() - antes < 4000, `tardó ${Math.round(performance.now() - antes)} ms`);
}));
