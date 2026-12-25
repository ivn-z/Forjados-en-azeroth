import assert from "node:assert/strict";
import { test } from "node:test";
import { APELLIDO, enLaBase, inventarClave, inventarNombre } from "./util.mjs";

const registrar = (base, datos = {}) => {
  const nombre = inventarNombre();
  const suyos = { p_usuario: nombre, p_clave: inventarClave(), p_personaje: nombre, p_apellido: APELLIDO, p_clase: "MAGO", p_rol: "DPS", p_mensaje: null, p_discord: null, ...datos };
  return base.llamar(null, "registrar", suyos).then(() => suyos);
};
const beta = (base, abierta) => base.filas("update seg_parametros set valor = $1 where codigo = 'BETA_ABIERTA'", [abierta ? "1" : "0"]);

test("la contraseña se guarda con bcrypt, y no queda en ningún otro lado", enLaBase(async (base) => {
  const { p_usuario: usuario, p_clave: clave } = await registrar(base);
  const [cuenta] = await base.filas("select u.encrypted_password, u.email, u.raw_user_meta_data::text || u.raw_app_meta_data::text as datos from auth.users u join seg_usuarios s on s.auth_id = u.id where s.usuario = upper($1)", [usuario]);
  assert.match(cuenta.encrypted_password, /^\$2a\$10\$/);
  assert.equal(cuenta.email, `${usuario.toLowerCase()}@forjados.invalid`);
  assert.ok(!cuenta.datos.includes(clave));
  assert.equal(await base.valor("select extensions.crypt($1, $2) = $2", [clave, cuenta.encrypted_password]), true);
}));

test("las contraseñas flojas o demasiado largas no entran", enLaBase(async (base) => {
  const nombre = inventarNombre();
  await base.falla(() => registrar(base, { p_clave: "corta1" }), /al menos 10 caracteres/);
  await base.falla(() => registrar(base, { p_usuario: nombre, p_personaje: nombre, p_clave: `x${nombre.toUpperCase()}x` }), /no puede incluir tu usuario/);
  // bcrypt mira solo los primeros 72 bytes: más larga daría una seguridad que no es.
  await base.falla(() => registrar(base, { p_clave: "ñ".repeat(37) }), /hasta \d+/);
  await registrar(base, { p_clave: "ñ".repeat(36) });
  await base.falla(() => registrar(base, { p_usuario: "con espacios" }), /P0001|usuario/i);
}));

test("ingresar no dice si el usuario existe, y a los cinco intentos la cuenta espera quince minutos", enLaBase(async (base) => {
  const persona = await base.crear();
  const ingresar = (usuario, clave) => base.llamar(null, "ingresar", { p_usuario: usuario, p_clave: clave });
  assert.equal(await ingresar("NO.EXISTE", inventarClave()), null);
  assert.equal(await ingresar(persona.usuario.toLowerCase(), persona.clave), `${persona.usuario.toLowerCase()}@forjados.invalid`);
  for (let intento = 0; intento < 5; intento += 1) {
    assert.equal(await ingresar(persona.usuario, inventarClave()), null);
  }
  assert.equal(await ingresar(persona.usuario, persona.clave), null);
  // El bloqueo vale también para quien le habla directo al servicio de cuentas de Supabase.
  assert.ok(await base.valor("select banned_until > now() from auth.users where id = $1", [persona.auth]));
  assert.ok(await base.valor("select s.bloqueado_hasta = u.banned_until from seg_usuarios s join auth.users u on u.id = s.auth_id where s.id = $1", [persona.cuenta]));
  await base.filas("update seg_usuarios set bloqueado_hasta = now() - interval '1 second' where id = $1", [persona.cuenta]);
  assert.ok(await ingresar(persona.usuario, persona.clave));
}));

test("un código sirve una vez, vence, y en la base queda solo su huella", enLaBase(async (base) => {
  const gm = await base.crear({ rango: "GM" });
  const persona = await base.crear();
  const { codigo, vence_el: vence } = await base.llamar(gm, "cuenta_codigo", { p_cuenta: persona.cuenta });
  assert.ok(new Date(vence) > new Date());
  assert.equal(await base.valor("select count(*)::int from seg_codigos where position(convert_to($1, 'utf8') in codigo_hash) > 0", [codigo.replaceAll("-", "")]), 0);
  assert.deepEqual((await base.llamar(null, "codigo_abrir", { p_codigo: codigo.toLowerCase() })).usuario, persona.usuario);
  const nueva = inventarClave();
  assert.equal(await base.llamar(null, "codigo_usar", { p_codigo: codigo, p_nueva: nueva, p_personaje: null, p_usuario: null }), persona.usuario);
  assert.ok(await base.llamar(null, "ingresar", { p_usuario: persona.usuario, p_clave: nueva }));
  assert.equal(await base.llamar(null, "ingresar", { p_usuario: persona.usuario, p_clave: persona.clave }), null);
  await base.falla(() => base.llamar(null, "codigo_abrir", { p_codigo: codigo }), "P0001");

  // Uno nuevo reemplaza al anterior, y vencido no sirve.
  const primero = await base.llamar(gm, "cuenta_codigo", { p_cuenta: persona.cuenta });
  const segundo = await base.llamar(gm, "cuenta_codigo", { p_cuenta: persona.cuenta });
  await base.falla(() => base.llamar(null, "codigo_abrir", { p_codigo: primero.codigo }), "P0001");
  await base.filas("update seg_codigos set vence_el = now() - interval '1 minute' where segusu_id = $1", [persona.cuenta]);
  await base.falla(() => base.llamar(null, "codigo_abrir", { p_codigo: segundo.codigo }), "P0001");
}));

test("sin beta, quien pide ingreso no entra hasta que lo aceptan; si lo rechazan, no queda su cuenta", enLaBase(async (base) => {
  await beta(base, false);
  const gm = await base.crear({ rango: "GM" });
  const [uno, otro] = [await registrar(base), await registrar(base)];
  assert.equal(await base.llamar(null, "ingresar", { p_usuario: uno.p_usuario, p_clave: uno.p_clave }), null);
  const miembro = ({ p_usuario: usuario }) => base.valor("select gldmie_id from seg_usuarios where usuario = upper($1) and situacion <> 'ANULADO'", [usuario]);
  await base.llamar(gm, "ingreso_aceptar", { p_miembro: await miembro(uno), p_rango: "RAIDER" });
  assert.ok(await base.llamar(null, "ingresar", { p_usuario: uno.p_usuario, p_clave: uno.p_clave }));
  await base.llamar(gm, "ingreso_rechazar", { p_miembro: await miembro(otro) });
  assert.equal(await base.valor("select count(*)::int from auth.users where email = lower($1) || '@forjados.invalid'", [otro.p_usuario]), 0);
  // Rechazado puede volver a pedirlo con el mismo nombre.
  await registrar(base, { p_usuario: otro.p_usuario, p_personaje: otro.p_personaje });
}));

test("al terminar la beta, cada uno vuelve al rango que tenía", enLaBase(async (base) => {
  await beta(base, false);
  const gm = await base.crear({ rango: "GM" });
  const raider = await base.crear({ rango: "RAIDER" });
  const rango = (miembro) => base.valor("select rango from gld_miembros where id = $1", [miembro]);
  await base.llamar(gm, "beta_cambiar", { p_abrir: true });
  assert.equal(await rango(raider.miembro), "OFFICER");
  const nuevo = await registrar(base);
  const suyo = await base.valor("select gldmie_id from seg_usuarios where usuario = upper($1)", [nuevo.p_usuario]);
  assert.equal(await rango(suyo), "OFFICER");
  assert.ok(await base.llamar(null, "ingresar", { p_usuario: nuevo.p_usuario, p_clave: nuevo.p_clave }));
  await base.llamar(gm, "beta_cambiar", { p_abrir: false });
  assert.equal(await rango(raider.miembro), "RAIDER");
  assert.equal(await rango(suyo), "PRUEBA");
}));

test("hay un solo GM de instalación, y su código no sirve dos veces", enLaBase(async (base) => {
  if (await base.valor("select app.gldmie_hay_gm()")) {
    await base.falla(() => base.valor("select app.instalacion_codigo()"), /ya tiene GM/);
    return;
  }
  await beta(base, false);
  const codigo = await base.valor("select app.instalacion_codigo()");
  const datos = () => {
    const nombre = inventarNombre();
    return { p_codigo: codigo, p_usuario: nombre, p_clave: inventarClave(), p_personaje: nombre, p_apellido: APELLIDO, p_clase: "MAGO", p_rol: "DPS" };
  };
  await base.falla(() => base.llamar(null, "crear_gm", { ...datos(), p_codigo: "AAAA-AAAA-AAAA" }), /no es válido/);
  await base.falla(() => base.llamar(null, "crear_gm", { ...datos(), p_apellido: null }), /^Falta el apellido del personaje\.$/);
  await base.llamar(null, "crear_gm", datos());
  await base.falla(() => base.llamar(null, "crear_gm", datos()), /ya tiene GM/);
}));

test("cambiar la contraseña pide la actual y cierra las otras sesiones", enLaBase(async (base) => {
  const persona = await base.crear();
  await base.filas("insert into auth.sessions (id, user_id, created_at, updated_at) values (gen_random_uuid(), $1, now(), now())", [persona.auth]);
  const nueva = inventarClave();
  assert.equal(await base.llamar(persona, "clave_cambiar", { p_actual: inventarClave(), p_nueva: nueva }), "La contraseña actual no es correcta.");
  assert.equal(await base.llamar(persona, "clave_cambiar", { p_actual: persona.clave, p_nueva: nueva }), null);
  assert.deepEqual((await base.filas("select id from auth.sessions where user_id = $1", [persona.auth])).map(({ id }) => id), [persona.sesion]);
}));
