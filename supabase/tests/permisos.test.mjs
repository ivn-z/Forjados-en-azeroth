import assert from "node:assert/strict";
import { test } from "node:test";
import { enLaBase } from "./util.mjs";

/* Lo que se puede tocar sin pasar por las reglas: nada. */

test("sin sesión se pueden llamar solo las seis puertas del ingreso", enLaBase(async (base) => {
  const suyas = await base.filas("select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute') order by 1");
  assert.deepEqual(suyas.map(({ proname }) => proname), ["codigo_abrir", "codigo_usar", "crear_gm", "ingresar", "ingreso_info", "registrar"]);
}));

/* Las puertas de public son de una línea y corren con los permisos de quien llama: por eso puede
   ejecutar también la función de adentro. Que no haya ninguna otra es lo que se comprueba acá. */
test("de las funciones de adentro, solo se pueden ejecutar las que están detrás de una puerta o de una política", enLaBase(async (base) => {
  const puertas = await base.filas("select proname, prosecdef, prosrc, has_function_privilege('anon', oid, 'execute') as de_anon from pg_proc where pronamespace = 'public'::regnamespace");
  const politicas = (await base.filas("select qual from pg_policies where schemaname = 'public'")).map(({ qual }) => qual).join(" ");
  const adentro = await base.filas("select proname, has_function_privilege('anon', oid, 'execute') as de_anon, has_function_privilege('authenticated', oid, 'execute') as con_sesion from pg_proc where pronamespace = 'app'::regnamespace");
  assert.ok(puertas.length >= 70);
  assert.deepEqual(puertas.filter(({ prosecdef }) => prosecdef), []);
  const detras = (nombre, lista) => lista.some(({ prosrc }) => new RegExp(`\\bapp\\.${nombre}\\b`).test(prosrc));
  assert.deepEqual(adentro.filter(({ proname, de_anon: suya }) => suya && !detras(proname, puertas.filter(({ de_anon: abierta }) => abierta))), []);
  assert.deepEqual(adentro.filter(({ proname, con_sesion: suya }) => suya && !detras(proname, puertas) && !new RegExp(`\\b${proname}\\b`).test(politicas)), []);
  const prohibidas = ["segcre_guardar", "segusu_crear_persona", "instalacion_codigo", "importar", "catalogo_cargar", "gldite_cargar"];
  assert.deepEqual(adentro.filter(({ proname, con_sesion: suya }) => suya && prohibidas.includes(proname)), []);
}));

test("toda función que corre con más permisos tiene fijo dónde busca las cosas", enLaBase(async (base) => {
  assert.deepEqual(await base.filas(`select proname from pg_proc
    where pronamespace = 'app'::regnamespace and prosecdef and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%')`), []);
}));

test("nadie escribe en las tablas, ni siquiera el GM", enLaBase(async (base) => {
  const permisos = await base.filas(`select grantee, table_schema, table_name, privilege_type from information_schema.role_table_grants
    where grantee in ('anon', 'authenticated', 'PUBLIC') and table_schema in ('public', 'app') and privilege_type <> 'SELECT'`);
  assert.deepEqual(permisos, []);
  const deAnon = await base.filas("select table_name from information_schema.role_table_grants where grantee in ('anon', 'PUBLIC') and table_schema in ('public', 'app')");
  assert.deepEqual(deAnon, []);
  const gm = await base.crear({ rango: "GM" });
  await base.falla(() => base.como(gm, () => base.filas("update public.gld_miembros set rango = 'GM'")), "42501");
  await base.falla(() => base.como(gm, () => base.filas("insert into public.gld_banco_stocks (gldite_id, cantidad) values (1, 1)")), "42501");
  await base.falla(() => base.como(gm, () => base.filas("delete from public.gld_loots where id > 0")), "42501");
}));

test("todas las tablas tienen RLS, y las políticas son solo para leer", enLaBase(async (base) => {
  assert.deepEqual(await base.filas("select relname from pg_class where relkind in ('r', 'p') and relnamespace in ('public'::regnamespace, 'app'::regnamespace) and not relrowsecurity"), []);
  assert.deepEqual(await base.filas("select tablename, policyname, cmd, roles from pg_policies where schemaname = 'public' and (cmd <> 'SELECT' or roles <> '{authenticated}')"), []);
}));

test("lo que se cree más adelante tampoco queda abierto", enLaBase(async (base) => {
  await base.filas("set local role postgres");
  await base.filas("create table public.nueva (id integer)");
  await base.filas("create function public.nueva_funcion() returns integer language sql as 'select 1'");
  await base.filas("reset role");
  assert.equal(await base.valor("select has_table_privilege('anon', 'public.nueva', 'select') or has_table_privilege('authenticated', 'public.nueva', 'select')"), false);
  assert.equal(await base.valor("select has_function_privilege('anon', 'public.nueva_funcion()', 'execute')"), false);
}));
