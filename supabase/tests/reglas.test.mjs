import assert from "node:assert/strict";
import { test } from "node:test";
import { queHoraEs } from "../../lib/fechas.ts";
import { APELLIDO, enLaBase, inventarClave, inventarNombre } from "./util.mjs";

/* Qué puede ver y hacer cada uno. Se prueba contra la base, sin la web en el medio. */

const contar = (base, persona, consulta, valores) => base.como(persona, () => base.valor(`select count(*)::int from ${consulta}`, valores));

test("un raider no ve borradores, notas, códigos, auditorías ni pedidos ajenos", enLaBase(async (base) => {
  const [raider, otro, gm] = [await base.crear(), await base.crear(), await base.crear({ rango: "GM" })];
  const raid = await base.abrirRaid();
  const item = await base.ponerEnBanco(5);
  await base.anotar(raid, raider);
  await base.filas("insert into gld_grupos (gldeve_id, gldper_id, version, grupo, posicion) values ($1, $2, 'BORRADOR', 1, 1)", [raid, raider.personaje]);
  await base.filas("insert into gld_notas (gldmie_id, texto) values ($1, 'algo privado')", [raider.miembro]);
  await base.filas("insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad) values ($1, $2, 1)", [otro.miembro, item.id]);
  await base.filas("insert into gld_integraciones (codigo, url) values ('DISCORD', 'https://discord.com/api/webhooks/1/x') on conflict do nothing");
  await base.llamar(gm, "cuenta_codigo", { p_cuenta: otro.cuenta });

  assert.equal(await contar(base, raider, "public.gld_grupos where gldeve_id = $1", [raid]), 0);
  assert.equal(await contar(base, raider, "public.gld_banco_pedidos where gldmie_id = $1", [otro.miembro]), 0);
  assert.equal(await contar(base, otro, "public.gld_banco_pedidos where gldmie_id = $1", [otro.miembro]), 1);
  for (const tabla of ["gld_notas", "seg_codigos", "seg_auditorias", "gld_integraciones"]) {
    // Sin filas o sin permiso: de cualquiera de las dos formas, no se ve.
    const visto = await base.como(raider, async () => {
      await base.filas("savepoint mira");
      try {
        return await base.valor(`select count(*)::int from public.${tabla}`);
      } catch (error) {
        assert.equal(error.code, "42501");
        await base.filas("rollback to savepoint mira");
        return 0;
      }
    });
    assert.equal(visto, 0, tabla);
  }
  const pagina = await base.llamar(raider, "pagina_raid", { p_evento: raid });
  assert.equal(pagina.tablero, null);
}));

test("hay datos que no salen por la tabla ni aunque se pidan", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  await base.filas("update gld_miembros set discord = 'x', mensaje_ingreso = 'y' where id = $1", [otro.miembro]);
  for (const columna of ["discord", "mensaje_ingreso", "motivo_baja"]) {
    await base.falla(() => base.como(raider, () => base.filas(`select ${columna} from public.gld_miembros`)), "42501");
  }
  await base.falla(() => base.como(raider, () => base.filas("select comentario from public.gld_respuestas")), "42501");
}));

test("un miembro no puede cambiar su rango, sus permisos, el banco ni lo de los demás", enLaBase(async (base) => {
  const [raider, otro] = [await base.crear(), await base.crear()];
  const raid = await base.abrirRaid();
  const item = await base.ponerEnBanco(5);
  await base.anotar(raid, otro);
  const intentos = {
    rango_cambiar: { p_miembro: raider.miembro, p_rango: "OFFICER" },
    permiso_dar: { p_cuenta: raider.cuenta, p_codigo: "BANCO" },
    beta_cambiar: { p_abrir: true },
    ver_como: { p_cuenta: otro.cuenta },
    cuenta_codigo: { p_cuenta: otro.cuenta },
    cuenta_bloquear: { p_cuenta: otro.cuenta, p_bloquear: true },
    banco_actualizar: { p_cambios: [{ gldite: item.id, nombre: item.nombre, habia: 5, cantidad: 0 }] },
    raid_abrir: { p_raid: 1, p_inicio: "2030-01-01T00:00:00Z" },
    raid_cancelar: { p_evento: raid },
    grupos_mover: { p_evento: raid, p_personaje: otro.personaje, p_grupo: 1, p_posicion: 1 },
    grupos_publicar: { p_evento: raid },
    asistencia_tomar: { p_evento: raid, p_personaje: otro.personaje, p_estado: "AUSENTE" },
    loot_cargar: { p_evento: raid, p_personaje: raider.personaje, p_item: "Algo" },
    miembro_dar_baja: { p_miembro: otro.miembro },
    miembro_invitar: { p_personajes: [{ nombre: inventarNombre(), clase: "MAGO", rol: "DPS" }] },
    nota_guardar: { p_miembro: otro.miembro, p_texto: "x" },
    notas_ver: { p_miembro: otro.miembro },
    pagina_altas: {}, pagina_cuentas: {}, pagina_grupos: {}, pagina_asistencia: {}, pagina_actualizar: {},
    pagina_pedidos: { p_todos: true },
    discord_conectar: { p_url: "https://discord.com/api/webhooks/1/x" },
    discord_publicar: { p_mensaje: "x" },
    personaje_corregir: { p_personaje: otro.personaje, p_nombre: inventarNombre(), p_apellido: null, p_clase: "MAGO", p_rol: "DPS" },
    personaje_quitar: { p_personaje: otro.personaje },
    personaje_elegir: { p_personaje: otro.personaje },
    raid_responder: { p_evento: raid, p_respuesta: "NO", p_personaje: otro.personaje },
  };
  for (const [funcion, datos] of Object.entries(intentos)) {
    await base.falla(() => base.llamar(raider, funcion, datos), /permiso|solo (el|un) GM|solo del GM|solo por el GM|no está en tu cuenta|tus personajes|Esto lo puede hacer/i).catch((error) => {
      throw new Error(`${funcion}: ${error.message}`);
    });
  }
  assert.equal(await base.valor("select cantidad from gld_banco_stocks where gldite_id = $1", [item.id]), 5);
}));

test("cada permiso abre lo suyo y nada más", enLaBase(async (base) => {
  await base.filas("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  const paginas = { GRUPOS: ["pagina_grupos"], BANCO: ["pagina_actualizar"], ASISTENCIA: ["pagina_asistencia"], MIEMBROS: ["pagina_altas"], CUENTAS: ["pagina_cuentas"] };
  for (const permiso of Object.keys(paginas)) {
    const officer = await base.crear({ rango: "OFFICER", permisos: [permiso] });
    assert.deepEqual((await base.llamar(officer, "sesion")).permisos, [permiso]);
    for (const [otro, funciones] of Object.entries(paginas)) {
      for (const funcion of funciones) {
        if (otro === permiso) {
          assert.ok(await base.llamar(officer, funcion));
        } else {
          await base.falla(() => base.llamar(officer, funcion), "42501");
        }
      }
    }
  }
}));

test("sin sesión, o con una que se cerró, no hay nada para ver", enLaBase(async (base) => {
  const raider = await base.crear();
  assert.ok(await base.llamar(raider, "sesion"));
  await base.falla(() => base.llamar(null, "pagina_raid"), "42501");
  assert.equal(await base.llamar({ ...raider, sesion: "00000000-0000-4000-8000-000000000000" }, "pagina_raid"), null);
  // El permiso de la web dura una hora: cerrar la sesión lo corta antes.
  await base.filas("delete from auth.sessions where user_id = $1", [raider.auth]);
  for (const funcion of ["sesion", "pagina_raid", "pagina_banco", "pagina_cuenta"]) {
    assert.equal(await base.llamar(raider, funcion), null, funcion);
  }
  assert.equal(await contar(base, raider, "public.gld_miembros"), 0);
}));

test("una baja o un bloqueo cortan el acceso en el momento", enLaBase(async (base) => {
  const gm = await base.crear({ rango: "GM" });
  const [uno, otro] = [await base.crear(), await base.crear()];
  await base.llamar(gm, "miembro_dar_baja", { p_miembro: uno.miembro });
  await base.llamar(gm, "cuenta_bloquear", { p_cuenta: otro.cuenta, p_bloquear: true });
  assert.equal(await base.llamar(uno, "sesion"), null);
  assert.equal(await base.llamar(otro, "sesion"), null);
  assert.equal(await base.valor("select count(*)::int from auth.sessions where user_id = any ($1)", [[uno.auth, otro.auth]]), 0);
  assert.ok(await base.valor("select banned_until > now() from auth.users where id = $1", [otro.auth]));
  assert.equal(await base.llamar(null, "ingresar", { p_usuario: otro.usuario, p_clave: otro.clave }), null);
}));

test("el GM puede mirar como otro, pero no hacer nada en su nombre", enLaBase(async (base) => {
  const [gm, raider] = [await base.crear({ rango: "GM" }), await base.crear()];
  await base.llamar(gm, "ver_como", { p_cuenta: raider.cuenta });
  const vista = await base.llamar(gm, "sesion");
  assert.deepEqual([vista.previa, vista.nombre, vista.gm, vista.permisos], [true, raider.nombre, false, []]);
  await base.falla(() => base.llamar(gm, "personaje_agregar", { p_nombre: inventarNombre(), p_apellido: null, p_clase: "MAGO", p_rol: "DPS" }), /vista previa/i);
  await base.llamar(gm, "ver_como", { p_cuenta: null });
  assert.equal((await base.llamar(gm, "sesion")).previa, false);
}));

test("la lista de asistencia acepta los nombres con su reino", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["ASISTENCIA"] });
  const [uno, otro] = [await base.crear(), await base.crear()];
  const raid = await base.abrirRaid();
  await base.anotar(raid, uno);
  const resultado = await base.llamar(officer, "asistencia_importar", { p_evento: raid, p_nombres: `${uno.nombre}-Reino Lejano\n${otro.nombre.toLowerCase()}, Nadie-Reino` });
  assert.deepEqual(resultado, { cargados: 2, sin_reconocer: "Nadie-Reino" });
}));

test("la base y la web dicen la misma hora, que es la del servidor del juego", enLaBase(async (base) => {
  // En invierno, en verano y justo cuando allá adelantan el reloj.
  for (const momento of ["2026-12-25T23:46:00Z", "2027-07-04T00:00:00Z", "2027-03-14T07:59:00Z", "2027-03-14T08:00:00Z"]) {
    assert.equal(await base.valor("select to_char(app.segpar_obtener_hora($1), 'HH24:MI')", [momento]), queHoraEs(new Date(momento)), momento);
  }
  const officer = await base.crear({ rango: "OFFICER", permisos: ["GRUPOS"] });
  const raid = await base.abrirRaid();
  await base.anotar(raid, officer);
  await base.filas("update gld_eventos set inicio = '2027-01-10T00:00:00Z' where id = $1", [raid]);
  assert.match(await base.llamar(officer, "grupos_mensaje", { p_evento: raid }), /^Barrow Deeps, sábado 9 de enero, 18:00 hora del servidor\n/);
}));

const beta = (base, abierta) => base.filas("update seg_parametros set valor = $1 where codigo = 'BETA_ABIERTA'", [abierta ? 1 : 0]);
const SUYO = { p_clase: "MAGO", p_rol: "DPS" };
const apellido = async (base, persona) => {
  const { apellido: suyo, apellido_provisorio: provisorio, falta_apellido: falta } = (await base.llamar(persona, "pagina_inicio")).personajes[0];
  return { suyo, provisorio, falta };
};

/** Todas las formas de cargar un personaje, con ese apellido y cada una con otro nombre. */
const cargar = (base, { raider, officer, raid }, suyo) => [
  (nombre) => base.llamar(null, "registrar", { p_usuario: nombre, p_clave: inventarClave(), p_personaje: nombre, p_apellido: suyo, ...SUYO }),
  (nombre) => base.llamar(raider, "personaje_agregar", { p_nombre: nombre, p_apellido: suyo, ...SUYO }),
  (nombre) => base.llamar(raider, "personaje_corregir", { p_personaje: raider.personaje, p_nombre: nombre, p_apellido: suyo, ...SUYO }),
  (nombre) => base.llamar(officer, "miembro_invitar", { p_personajes: [{ nombre, apellido: suyo, clase: "MAGO", rol: "DPS" }] }),
  (nombre) => base.llamar(officer, "raid_sumar_externo", { p_evento: raid, p_nombre: nombre, p_apellido: suyo, ...SUYO }),
];
async function quienes(base) {
  const [raider, officer] = [await base.crear(), await base.crear({ rango: "OFFICER", permisos: ["GRUPOS", "MIEMBROS"] })];
  return { raider, officer, raid: await base.abrirRaid() };
}

test("sin beta, ningún personaje se carga ni se corrige sin apellido", enLaBase(async (base) => {
  await beta(base, false);
  const gente = await quienes(base);
  for (const vacio of [null, "  ", "-"]) {
    for (const forma of cargar(base, gente, vacio)) {
      await base.falla(() => forma(inventarNombre()), /^Falta el apellido del personaje\.$/);
    }
  }
  // Quien ya estaba sin apellido puede usar la app igual, y se lo pone cuando quiere.
  const { raider, raid } = gente;
  assert.deepEqual(await apellido(base, raider), { suyo: null, provisorio: false, falta: true });
  await base.llamar(raider, "raid_responder", { p_evento: raid, p_respuesta: "VOY" });
  await base.llamar(raider, "personaje_corregir", { p_personaje: raider.personaje, p_nombre: raider.nombre, p_apellido: " de la montaña ", ...SUYO });
  assert.deepEqual(await apellido(base, raider), { suyo: "De La Montaña", provisorio: false, falta: false });
}));

test("en la beta, a quien no pone apellido le queda Forever, y al terminarla se le pide el suyo", enLaBase(async (base) => {
  await beta(base, true);
  const gente = await quienes(base);
  const { raider } = gente;
  for (const vacio of [null, "  ", "-"]) {
    for (const forma of cargar(base, gente, vacio)) {
      const nombre = inventarNombre();
      await forma(nombre);
      assert.deepEqual(await base.filas("select apellido, apellido_provisorio from gld_personajes where nombre = $1", [nombre]), [{ apellido: "Forever", apellido_provisorio: "S" }]);
    }
  }
  assert.deepEqual(await apellido(base, raider), { suyo: "Forever", provisorio: true, falta: false });
  // Hay quien se llama Forever de verdad: a ese no hay nada que pedirle.
  const otro = await base.crear();
  await base.llamar(otro, "personaje_corregir", { p_personaje: otro.personaje, p_nombre: otro.nombre, p_apellido: "forever", ...SUYO });
  assert.deepEqual(await apellido(base, otro), { suyo: "Forever", provisorio: false, falta: false });
  // Dos que se llaman igual y no ponen apellido son el mismo.
  await base.falla(() => base.llamar(raider, "personaje_agregar", { p_nombre: otro.nombre, p_apellido: null, ...SUYO }), new RegExp(`^${otro.nombre} Forever ya está cargado\\.$`));

  await beta(base, false);
  assert.deepEqual(await apellido(base, raider), { suyo: "Forever", provisorio: true, falta: true });
  assert.deepEqual(await apellido(base, otro), { suyo: "Forever", provisorio: false, falta: false });
  await base.llamar(raider, "personaje_corregir", { p_personaje: raider.personaje, p_nombre: raider.nombre, p_apellido: APELLIDO, ...SUYO });
  assert.deepEqual(await apellido(base, raider), { suyo: APELLIDO, provisorio: false, falta: false });
}));

test("quien ya vino de afuera es el mismo, aunque entonces se lo haya cargado sin apellido", enLaBase(async (base) => {
  const officer = await base.crear({ rango: "OFFICER", permisos: ["GRUPOS", "MIEMBROS"] });
  const raid = await base.abrirRaid();
  const nombre = inventarNombre();
  const viejo = Number(await base.valor("insert into gld_personajes (nombre, gldcla_id, rol, es_principal) values ($1, app.gldcla_obtener_id('MAGO'), 'DPS', 'N') returning id", [nombre]));
  const sumar = (apellido) => base.llamar(officer, "raid_sumar_externo", { p_evento: raid, p_nombre: nombre.toLowerCase(), p_apellido: apellido, p_clase: "MAGO", p_rol: "DPS" });
  const cargados = async () => (await base.filas("select id, apellido, gldmie_id is not null as de_la_guild from gld_personajes where nombre = $1 order by id", [nombre])).map(({ id, ...demas }) => ({ id: Number(id), ...demas }));
  await sumar(APELLIDO);
  await sumar(APELLIDO.toUpperCase());
  assert.deepEqual(await cargados(), [{ id: viejo, apellido: APELLIDO, de_la_guild: false }]);
  // En la beta se puede cargar solo el nombre.
  await beta(base, true);
  await sumar(null);
  assert.deepEqual(await cargados(), [{ id: viejo, apellido: APELLIDO, de_la_guild: false }]);
  // Con otro apellido es otra persona. Y si hay dos que se llaman igual, no se adivina cuál es.
  await sumar("Fuelle");
  await sumar(null);
  await sumar("");
  assert.deepEqual((await cargados()).map(({ apellido }) => apellido), [APELLIDO, "Fuelle", "Forever"]);
  // Si después entra a la guild, lo que jugó es suyo.
  const invitar = () => base.llamar(officer, "miembro_invitar", { p_personajes: [{ nombre, apellido: APELLIDO, clase: "PALADIN", rol: "HEALER" }] });
  await invitar();
  assert.deepEqual((await cargados())[0], { id: viejo, apellido: APELLIDO, de_la_guild: true });
  await base.falla(invitar, new RegExp(`^${nombre} ${APELLIDO} ya está cargado\\.$`));
}));
