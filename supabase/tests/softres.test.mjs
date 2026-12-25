import assert from "node:assert/strict";
import { test } from "node:test";
import { APELLIDO, enLaBase, inventarNombre } from "./util.mjs";

/* Las reservas que se leen de softres.it. Acá contesta uno de mentira: nunca se sale a internet. */

const LISTA = "https://softres.it/raid/Prueba1";

async function fingirSoftres(base) {
  await base.filas("create temp table contestaciones (id bigint generated always as identity, codigo integer, contenido text)");
  await base.filas("create temp table pedidos_a_softres (url text)");
  await base.filas("grant all on contestaciones, pedidos_a_softres to public");
  await base.filas("update seg_parametros set valor = 120 where codigo = 'SOFTRES_SEGUNDOS'");
  await base.filas(`create or replace function app.softres_pedir(p_url text, out codigo integer, out contenido text) language plpgsql as $$
    begin
      insert into pg_temp.pedidos_a_softres values (p_url);
      select una.codigo, una.contenido into codigo, contenido from pg_temp.contestaciones una order by una.id desc limit 1;
    end $$`);
}
const contesta = (base, codigo, contenido = "") => base.filas("insert into contestaciones (codigo, contenido) values ($1, $2)", [codigo, typeof contenido === "string" ? contenido : JSON.stringify(contenido)]);
const veces = (base) => base.valor("select count(*)::int from pedidos_a_softres");

/** Una reserva como la manda softres.it, con todo lo que no hace falta. */
const reserva = (name, items, mas = {}) => ({ id: 1, user_id: 9, name, spec: 63, note: null, items, hidden: false, user: { id: 9, name: "cuenta.de.discord", discord_id: "123456789012345678" }, ...mas });
const lista = (reserves, mas = {}) => ({ id: "Prueba1", hide_reserves: false, locked: false, reserve_limit: 2, reserves, ...mas });

async function raidConLista(base, ...anotados) {
  const raid = await base.abrirRaid();
  await base.filas("update gld_eventos_cores set softres_url = $2 where gldeve_id = $1", [raid, LISTA]);
  for (const persona of anotados) {
    await base.anotar(raid, persona);
  }
  return raid;
}
const revisar = (base, persona, raid, ya = false) => base.llamar(persona, "reservas_revisar", { p_evento: raid, p_ya: ya });
const pagina = (base, persona, raid) => base.llamar(persona, "pagina_raid", { p_evento: raid });
/** Como si la última lectura hubiera sido hace un rato. */
const pasaron = (base, segundos) => base.filas("update gld_reservas set intento_el = now() - make_interval(secs => $1)", [segundos]);
const numeros = (items) => items?.map(({ id_juego }) => id_juego) ?? null;

test("de cada uno se ve qué reservó, y a quien reservó no se le recuerda nada", enLaBase(async (base) => {
  await fingirSoftres(base);
  const [uno, dos, officer] = [await base.crear(), await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["GRUPOS"] })];
  const raid = await raidConLista(base, uno, dos);
  await base.filas("select app.gldite_obtener_id('Espada de prueba', 990001, 'EQUIPO', 'EPICO', 'inv_sword_39', 'Test Sword')");
  await contesta(base, 200, lista([reserva(uno.nombre, [990001, 990002, 990001]), reserva("Nadie Conocido", [990001])]));

  const antes = await pagina(base, uno, raid);
  assert.deepEqual([antes.sr.leidas, antes.sr.mios], [false, null]);
  const huella = await revisar(base, uno, raid);
  assert.notEqual(huella, antes.sr.lectura);
  const suya = await pagina(base, uno, raid);
  assert.deepEqual([suya.sr.leidas, suya.sr.lectura, suya.sr.sin_anotarse], [true, huella, null]);
  assert.deepEqual(suya.sr.mios.map(({ item, item_en, id_juego, calidad, cantidad }) => [item, item_en, id_juego, calidad, cantidad]),
    [["Espada de prueba", "Test Sword", 990001, "EPICO", 2], ["Ítem 990002", "Item 990002", 990002, "COMUN", 1]]);
  const de = (persona) => suya.anotados.find(({ nombre }) => nombre === persona.nombre).sr;
  assert.deepEqual([numeros(de(uno)), numeros(de(dos))], [[990001, 990002], null]);
  // Quien arma la raid ve además quién reservó sin anotarse.
  assert.deepEqual((await pagina(base, officer, raid)).sr.sin_anotarse, ["Nadie Conocido"]);

  // Nadie avisó nada, y el inicio ya lo sabe. Quien falta todavía puede avisar a mano.
  const inicio = (persona) => base.llamar(persona, "pagina_inicio");
  const reservo = async (persona) => (await inicio(persona)).raids.find(({ id }) => id === raid).reservo;
  assert.deepEqual([await reservo(uno), await reservo(dos)], [true, false]);
  await base.llamar(dos, "reservas_hechas", { p_evento: raid });
  assert.equal(await reservo(dos), true);
  assert.equal((await inicio(uno)).lectura, await revisar(base, uno, null));

  // De softres.it queda solo el nombre del personaje y los ítems.
  assert.ok(!/discord|123456789012345678/.test(JSON.stringify(await base.filas("select * from gld_reservas"))));
}));

test("reconoce a cada uno por su personaje, aunque lo haya escrito distinto o falte un apellido", enLaBase(async (base) => {
  await fingirSoftres(base);
  const gente = {};
  await base.filas("update seg_parametros set valor = 0 where codigo = 'BETA_ABIERTA'");
  for (const quien of ["igual", "corto", "largo", "distinto", "alt", "repetido", "falta"]) {
    gente[quien] = await base.crear();
  }
  const apellidar = (persona, apellido) => base.filas("update gld_personajes set apellido = $2 where id = $1", [persona.personaje, apellido]);
  await apellidar(gente.igual, "Yunque");
  await apellidar(gente.corto, "Martillo");
  await apellidar(gente.distinto, "Tenaza");
  const alt = inventarNombre();
  await base.llamar(gente.alt, "personaje_agregar", { p_nombre: alt, p_apellido: APELLIDO, p_clase: "DRUIDA", p_rol: "HEALER" });
  const raid = await raidConLista(base, ...Object.values(gente));
  await contesta(base, 200, lista([
    reserva(`  ${gente.igual.nombre.toLowerCase().replace("prueba", "pruébá")}   yunque-Reino`, [1]), // tildes, espacios y reino
    reserva(gente.corto.nombre, [2]), // le falta el apellido que tiene en la app
    reserva(`${gente.largo.nombre} Fuelle`, [3]), // tiene el que falta en la app
    reserva(`${gente.distinto.nombre} Otro`, [4]), // es otra persona
    reserva(alt.toUpperCase(), [5]),
    reserva(`${gente.repetido.nombre} Uno`, [6]), // con dos que se llaman igual no se sabe cuál es
    reserva(`${gente.repetido.nombre} Dos`, [7]),
  ]));
  await revisar(base, gente.igual, raid);
  const { anotados } = await pagina(base, gente.igual, raid);
  const visto = Object.fromEntries(Object.entries(gente).map(([quien, { nombre }]) => [quien, numeros(anotados.find((uno) => uno.nombre === nombre).sr)]));
  assert.deepEqual(visto, { igual: [1], corto: [2], largo: [3], distinto: null, alt: [5], repetido: null, falta: null });
}));

test("el Forever que pone la app no cuenta como apellido, y el de verdad sí", enLaBase(async (base) => {
  await fingirSoftres(base);
  await base.filas("update seg_parametros set valor = 1 where codigo = 'BETA_ABIERTA'");
  const [provisorio, copiado, deVerdad] = [await base.crear(), await base.crear(), await base.crear()];
  await base.filas("update gld_personajes set apellido = 'Forever' where id = $1", [deVerdad.personaje]);
  // Otro que se llama igual que el segundo, pero con apellido.
  const tocayo = await base.crear();
  await base.filas("update gld_personajes set nombre = $2, apellido = $3 where id = $1", [tocayo.personaje, copiado.nombre, APELLIDO]);
  const raid = await raidConLista(base, provisorio, copiado, deVerdad, tocayo);
  await contesta(base, 200, lista([
    reserva(`${provisorio.nombre} Fuelle`, [1]), // se anotó con el que tiene en el juego
    reserva(`${copiado.nombre} Forever`, [2]), // copió el que ve en la app
    reserva(`${copiado.nombre} ${APELLIDO}`, [3]),
    reserva(`${deVerdad.nombre} Fuelle`, [4]), // es otra persona
  ]));
  await revisar(base, provisorio, raid);
  const { anotados } = await pagina(base, provisorio, raid);
  const de = ({ personaje }) => numeros(anotados.find(({ id }) => id === personaje).sr);
  assert.deepEqual([provisorio, copiado, tocayo, deVerdad].map(de), [[1], [2], [3], null]);
}));

test("cada lista se lee cada tanto, la mire quien la mire", enLaBase(async (base) => {
  await fingirSoftres(base);
  const [uno, dos] = [await base.crear(), await base.crear()];
  const raid = await raidConLista(base, uno, dos);
  await contesta(base, 200, lista([]));
  const vacia = await revisar(base, uno, raid);
  assert.equal(await revisar(base, dos, raid), vacia);
  assert.equal(await revisar(base, dos, raid, true), vacia);
  assert.equal(await veces(base), 1);
  // Quien vuelve de reservar no espera dos minutos.
  await contesta(base, 200, lista([reserva(dos.nombre, [990003])]));
  await pasaron(base, 30);
  assert.equal(await revisar(base, dos, raid), vacia);
  assert.equal(await veces(base), 1);
  assert.notEqual(await revisar(base, dos, raid, true), vacia);
  assert.equal(await veces(base), 2);
  // Sin decir cuál, se miran las que vienen; la que ya empezó, no.
  await base.filas("update gld_eventos_cores set softres_url = null where gldeve_id <> $1", [raid]);
  await pasaron(base, 200);
  await revisar(base, uno, null);
  assert.equal(await veces(base), 3);
  await base.filas("update gld_eventos set inicio = now() - interval '1 hour' where id = $1", [raid]);
  await pasaron(base, 200);
  await revisar(base, uno, null);
  assert.equal(await veces(base), 3);
  // Y se puede apagar.
  await base.filas("update seg_parametros set valor = 0 where codigo = 'SOFTRES_SEGUNDOS'");
  await revisar(base, uno, raid, true);
  assert.equal(await veces(base), 3);
}));

test("si softres.it no contesta queda lo último que se leyó, y si la lista no existe, se sabe", enLaBase(async (base) => {
  await fingirSoftres(base);
  const raider = await base.crear();
  const raid = await raidConLista(base, raider);
  const mirar = async (codigo, contenido) => {
    await contesta(base, codigo, contenido);
    await pasaron(base, 200);
    await revisar(base, raider, raid);
    const { reservas: [una], sr, raids } = await pagina(base, raider, raid);
    // Con un link que no es de ninguna lista, a nadie le falta reservar.
    assert.equal(raids.find(({ id }) => id === raid).reservas, una.no_existe ? 0 : 1);
    return [sr.leidas, una.no_existe, numeros(sr.mios)];
  };
  assert.deepEqual(await mirar(null), [false, false, null]);
  const buena = lista([reserva(raider.nombre, [990004])]);
  assert.deepEqual(await mirar(200, buena), [true, false, [990004]]);
  for (const [codigo, contenido] of [[null], [500, "error"], [200, "<html>"], [200, { reserves: "otra cosa" }], [200, lista([reserva(raider.nombre, ["x"])])]]) {
    assert.deepEqual(await mirar(codigo, contenido), [true, false, [990004]]);
  }
  assert.deepEqual(await mirar(404, "Not Found"), [false, true, null]);
  assert.deepEqual(await mirar(200, buena), [true, false, [990004]]);
  // De quien tiene escondidos los ítems se sabe que está. Si no se ven ni los nombres, no se dice que falte nadie.
  assert.deepEqual(await mirar(200, lista([reserva(raider.nombre, [990004], { hidden: true })], { hide_reserves: true })), [true, false, []]);
  assert.deepEqual(await mirar(200, lista([reserva(raider.nombre, null)])), [true, false, []]);
  assert.deepEqual(await mirar(200, lista([], { hide_reserves: true })), [false, false, null]);
}));

test("si cambia el link, lo que se leyó del anterior ya no vale", enLaBase(async (base) => {
  await fingirSoftres(base);
  const [raider, officer] = [await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["GRUPOS"] })];
  const raid = await raidConLista(base, raider);
  await contesta(base, 200, lista([reserva(raider.nombre, [990005])]));
  await revisar(base, raider, raid);
  assert.deepEqual(numeros((await pagina(base, raider, raid)).sr.mios), [990005]);
  const guardar = async (link) => base.llamar(officer, "reservas_guardar", { p_core: (await pagina(base, officer, raid)).reservas[0].id, p_url: link });
  await guardar("https://softres.it/raid/Prueba2");
  const { sr } = await pagina(base, raider, raid);
  assert.deepEqual([sr.mios, sr.leidas], [null, false]);
  // La lista nueva se lee sin esperar.
  await revisar(base, raider, raid);
  assert.deepEqual((await base.filas("select url from pedidos_a_softres")).map(({ url }) => url), [LISTA, "https://softres.it/raid/Prueba2"]);
  assert.deepEqual(numeros((await pagina(base, raider, raid)).sr.mios), [990005]);
  await guardar(null);
  const { sr: sinLista } = await pagina(base, raider, raid);
  assert.deepEqual([sinLista.mios, sinLista.leidas, sinLista.lectura], [null, false, null]);
}));

test("en la vista previa no se lee nada, y sin sesión tampoco", enLaBase(async (base) => {
  await fingirSoftres(base);
  const [gm, raider] = [await base.crear({ rango: "GM" }), await base.crear()];
  const raid = await raidConLista(base, raider);
  await base.llamar(gm, "ver_como", { p_cuenta: raider.cuenta });
  assert.equal(await revisar(base, gm, raid), (await pagina(base, gm, raid)).sr.lectura);
  await base.falla(() => revisar(base, null, raid), "42501");
  await base.falla(() => revisar(base, { ...raider, sesion: "00000000-0000-4000-8000-000000000000" }, raid), /Tu sesión no está activa/);
  assert.equal(await veces(base), 0);
  // La lectura no se puede pedir ni mirar por afuera.
  await base.falla(() => base.como(raider, () => base.filas("select * from public.gld_reservas")), "42501");
  await base.falla(() => base.como(raider, () => base.filas("select app.gldrsv_leer(1)")), "42501");
}));

test("a softres.it se le pregunta por la lista y nada más", enLaBase(async (base) => {
  if (!(await base.valor("select to_regclass('extensions.enviados') is not null"))) {
    return; // con la extensión http de verdad, esto saldría a internet
  }
  await base.filas("update seg_parametros set valor = 120 where codigo = 'SOFTRES_SEGUNDOS'");
  const raider = await base.crear();
  const raid = await raidConLista(base, raider);
  await base.filas("select set_config('prueba.http', '200', true), set_config('prueba.http_contenido', $1, true)", [JSON.stringify(lista([reserva(raider.nombre, [990006])]))]);
  await revisar(base, raider, raid);
  assert.deepEqual(await base.filas("select uri, content from extensions.enviados"), [{ uri: "https://softres.it/api/raid/Prueba1", content: null }]);
  assert.deepEqual(numeros((await pagina(base, raider, raid)).sr.mios), [990006]);
}));
