import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

/* Las pruebas crean gente y movimientos: solo se corren contra una base de esta máquina. */
const direccion = process.env.BASE_DE_PRUEBA ?? "postgresql://postgres@127.0.0.1:5432/forjados_prueba";
if (!["127.0.0.1", "localhost"].includes(new URL(direccion).hostname)) {
  throw new Error("BASE_DE_PRUEBA tiene que ser una base local.");
}
const conexiones = new pg.Pool({ connectionString: direccion, max: 4 });
after(() => conexiones.end());

export const APELLIDO = "Martillo";
export const inventarNombre = () => `Prueba${Array.from({ length: 8 }, () => String.fromCharCode(97 + randomInt(26))).join("")}`;
export const inventarClave = () => randomBytes(12).toString("base64url");

/** Una conexión adentro de una transacción que al final se deshace: cada prueba deja la base como estaba. */
export function enLaBase(prueba) {
  return async () => {
    const cliente = await conexiones.connect();
    try {
      await cliente.query("begin");
      await prueba(new Base(cliente));
    } finally {
      await cliente.query("rollback");
      cliente.release();
    }
  };
}

/** Para lo que necesita dos personas al mismo tiempo: acá sí queda guardado, y lo borra quien la usa. */
export const abrir = async () => new Base(await conexiones.connect());

class Base {
  constructor(cliente) {
    this.cliente = cliente;
  }

  async filas(texto, valores = []) {
    return (await this.cliente.query(texto, valores)).rows;
  }

  async valor(texto, valores = []) {
    return Object.values((await this.filas(texto, valores))[0] ?? {})[0];
  }

  /** Alguien con cuenta y con la sesión abierta. */
  async crear({ rango = "RAIDER", clase = "MAGO", rol = "DPS", situacion = "ACTIVO", permisos = [] } = {}) {
    const nombre = inventarNombre();
    const persona = { nombre, usuario: nombre.toUpperCase(), clave: inventarClave(), sesion: randomUUID() };
    persona.miembro = Number(await this.valor("select app.segusu_crear_persona($1, $2, $3, $4, $5, null, $6, $7)", [rango, situacion, persona.usuario, persona.clave, nombre, clase, rol]));
    const [cuenta] = await this.filas("select id, auth_id from seg_usuarios where gldmie_id = $1", [persona.miembro]);
    persona.cuenta = Number(cuenta.id);
    persona.auth = cuenta.auth_id;
    persona.personaje = Number(await this.valor("select id from gld_personajes where gldmie_id = $1", [persona.miembro]));
    await this.filas("insert into auth.sessions (id, user_id, created_at, updated_at) values ($1, $2, now(), now())", [persona.sesion, persona.auth]);
    for (const codigo of permisos) {
      await this.filas("insert into seg_permisos_usuarios (segusu_id, segper_id) select $1, id from seg_permisos where codigo = $2", [persona.cuenta, codigo]);
    }
    return persona;
  }

  /** Hace algo con los permisos de esa persona, como si llamara desde la web. Con null, sin sesión. */
  async como(persona, hacer) {
    const datos = persona ? { sub: persona.auth, role: "authenticated", session_id: persona.sesion } : { role: "anon" };
    await this.filas("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(datos)]);
    await this.filas(`set local role ${persona ? "authenticated" : "anon"}`);
    try {
      return await hacer(this);
    } finally {
      // Si algo falló, la transacción ya no acepta nada más: la deja quien la abrió.
      await this.filas("reset role").catch(() => {});
      await this.filas("select set_config('request.jwt.claims', '', true)").catch(() => {});
    }
  }

  llamar(persona, funcion, datos = {}) {
    const nombres = Object.keys(datos);
    const lista = nombres.map((nombre, indice) => `${nombre} => $${indice + 1}`).join(", ");
    const valores = Object.values(datos).map((uno) => (uno !== null && typeof uno === "object" ? JSON.stringify(uno) : uno));
    return this.como(persona, () => this.valor(`select public.${funcion}(${lista})`, valores));
  }

  /** Lo que se intenta tiene que fallar con ese código o ese mensaje, y no dejar nada a medias. */
  async falla(intentar, esperado) {
    await this.filas("savepoint intento");
    let error;
    try {
      await intentar();
    } catch (suyo) {
      error = suyo;
    }
    await this.filas("rollback to savepoint intento");
    assert.ok(error, "Se esperaba que fallara");
    if (esperado instanceof RegExp) {
      assert.match(error.message, esperado);
    } else {
      assert.equal(error.code, esperado, error.message);
    }
  }

  async abrirRaid(nombre = "Barrow Deeps") {
    const id = Number(await this.valor("insert into gld_eventos (gldrai_id, inicio) select id, now() + interval '3 days' from gld_raids where nombre = $1 returning id", [nombre]));
    await this.filas("insert into gld_eventos_cores (gldeve_id, core) values ($1, 1)", [id]);
    return id;
  }

  async anotar(raid, persona, respuesta = "VOY") {
    await this.filas("insert into gld_respuestas (gldeve_id, gldper_id, respuesta) values ($1, $2, $3)", [raid, persona.personaje, respuesta]);
  }

  async ponerEnBanco(cantidad) {
    const nombre = `Ítem ${inventarNombre()}`;
    const id = Number(await this.valor("select app.gldite_obtener_id($1, null, 'MATERIALES', 'RARO')", [nombre]));
    await this.filas("insert into gld_banco_stocks (gldite_id, cantidad) values ($1, $2)", [id, cantidad]);
    return { id, nombre };
  }

  soltar() {
    this.cliente.release();
  }
}
