import { randomBytes, randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test as base, expect, type BrowserContext, type Locator, type Page } from "@playwright/test";
import pg from "pg";

/* Las pruebas crean gente, raids y movimientos: solo se corren contra una base de esta máquina. */
const direccion = process.env.BASE_DE_PRUEBA ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (!["127.0.0.1", "localhost"].includes(new URL(direccion).hostname)) {
  throw new Error("BASE_DE_PRUEBA tiene que ser una base local.");
}
const conexiones = new pg.Pool({ connectionString: direccion, max: 2, allowExitOnIdle: true });

export async function sql<T extends object = Record<string, unknown>>(texto: string, valores: unknown[] = []): Promise<T[]> {
  return (await conexiones.query(texto, valores)).rows as T[];
}

/** Un solo valor. */
export async function valor<T = number>(texto: string, valores: unknown[] = []): Promise<T> {
  return Object.values((await sql(texto, valores))[0] ?? {})[0] as T;
}

export interface Persona {
  usuario: string;
  clave: string;
  nombre: string;
  miembro: number;
}

/** Contraseñas de un rato, distintas en cada corrida. */
export const inventarClave = () => randomBytes(12).toString("base64url");
export const APELLIDO = "Martillo";
export const inventarNombre = () => `Prueba${Array.from({ length: 7 }, () => String.fromCharCode(97 + randomInt(26))).join("")}`;

interface Datos {
  rango?: string;
  clase?: string;
  rol?: string;
  situacion?: string;
  permisos?: string[];
}

/** Alguien con cuenta, listo para entrar. */
export async function crearPersona({ rango = "RAIDER", clase = "MAGO", rol = "DPS", situacion = "ACTIVO", permisos }: Datos = {}): Promise<Persona> {
  const nombre = inventarNombre();
  const persona = { usuario: nombre.toUpperCase(), clave: inventarClave(), nombre };
  const miembro = Number(await valor("select app.segusu_crear_persona($1, $2, $3, $4, $5, $6, $7, $8)", [rango, situacion, persona.usuario, persona.clave, nombre, APELLIDO, clase, rol]));
  for (const codigo of permisos ?? []) {
    await sql(`insert into seg_permisos_usuarios (segusu_id, segper_id)
      select segusu.id, segper.id from seg_usuarios segusu, seg_permisos segper where segusu.gldmie_id = $1 and segper.codigo = $2
      on conflict (segusu_id, segper_id) do update set situacion = 'ACTIVO'`, [miembro, codigo]);
  }
  return { ...persona, miembro };
}

const ARCHIVO = "pruebas/web/.gm.json";
export const guardarGm = (gm: Persona) => writeFileSync(ARCHIVO, JSON.stringify(gm));
export const leerGm = (): Persona => {
  if (!existsSync(ARCHIVO)) {
    throw new Error("Falta preparar la base: corré todas las pruebas, no una sola.");
  }
  return JSON.parse(readFileSync(ARCHIVO, "utf8"));
};

/** Una raid abierta, dentro de unos días. */
export async function abrirRaid(nombre = "Barrow Deeps", enDias = 3): Promise<number> {
  const id = await valor("insert into gld_eventos (gldrai_id, inicio) select id, now() + make_interval(days => $2) from gld_raids where nombre = $1 returning id", [nombre, enDias]);
  await sql("insert into gld_eventos_cores (gldeve_id, core) values ($1, 1)", [id]);
  return Number(id);
}

export async function anotar(evento: number, persona: Persona, respuesta = "VOY"): Promise<number> {
  const personaje = await valor("select id from gld_personajes where gldmie_id = $1 and es_principal = 'S'", [persona.miembro]);
  await sql("insert into gld_respuestas (gldeve_id, gldper_id, respuesta) values ($1, $2, $3)", [evento, personaje, respuesta]);
  return Number(personaje);
}

/** Como si la base acabara de leer esto en softres.it, en la lista de esa raid. */
export async function leerLista(evento: number, reservas: [nombre: string, items: number[]][], estado = "LEIDA") {
  await sql(`insert into gld_reservas (gldeco_id, softres_url, estado, gente, leida_el)
    select id, softres_url, $3, app.gldrsv_reconocer($2), now() from gld_eventos_cores where gldeve_id = $1
    on conflict (gldeco_id) do update set softres_url = excluded.softres_url, estado = excluded.estado, gente = excluded.gente`,
  [evento, JSON.stringify(reservas.map(([name, items]) => ({ name, items }))), estado]);
}

/** Vuelve a la app después de haber estado en otra ventana. */
export const volver = (pagina: Page) => pagina.evaluate(() => window.dispatchEvent(new Event("focus")));

/** Pone en el banco un ítem que no hay, con un nombre que no se repite. */
export async function llenarBanco(cantidad: number): Promise<{ id: number; nombre: string }> {
  const nombre = `Ítem ${inventarNombre()}`;
  const id = Number(await valor("select app.gldite_obtener_id($1, null, 'MATERIALES', 'RARO', null, $2)", [nombre, `${nombre} en inglés`]));
  await sql("insert into gld_banco_stocks (gldite_id, cantidad) values ($1, $2)", [id, cantidad]);
  return { id, nombre };
}

/** Anota si el navegador se quejó de algo, y reemplaza lo de afuera: las pruebas no dependen de otros sitios. */
async function vigilar(contexto: BrowserContext, quejas: string[]) {
  await contexto.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (ruta) => (ruta.request().resourceType() === "image"
    ? ruta.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" })
    : ruta.fulfill({ contentType: ruta.request().resourceType() === "script" ? "text/javascript" : "text/html", body: "" })));
  contexto.on("console", (mensaje) => mensaje.type() === "error" && quejas.push(`${mensaje.page()?.url()}: ${mensaje.text()}`));
  contexto.on("weberror", (error) => quejas.push(String(error.error())));
}

interface Extras {
  quejas: string[];
  /** Abre la app en otro navegador, para que la use otra persona al mismo tiempo. */
  otra: () => Promise<Page>;
}

export const test = base.extend<Extras>({
  quejas: [async ({ context }, usar) => {
    const quejas: string[] = [];
    await vigilar(context, quejas);
    await usar(quejas);
    expect(quejas).toEqual([]);
  }, { auto: true }],
  otra: async ({ browser, quejas, baseURL, viewport, isMobile, hasTouch, locale, timezoneId }, usar) => {
    const abiertos: BrowserContext[] = [];
    await usar(async () => {
      const contexto = await browser.newContext({ baseURL, viewport, isMobile, hasTouch, locale, timezoneId });
      abiertos.push(contexto);
      await vigilar(contexto, quejas);
      return contexto.newPage();
    });
    await Promise.all(abiertos.map((contexto) => contexto.close()));
  },
});

/** La página de inicio, que es a donde lleva el ingreso. */
export const INICIO = /^https?:\/\/[^/]+\/$/;

export async function entrar(pagina: Page, { usuario, clave }: Pick<Persona, "usuario" | "clave">, destino = INICIO) {
  if (!pagina.url().includes("/ingresar")) {
    await pagina.goto("/ingresar");
  }
  await pagina.getByLabel("Usuario", { exact: true }).fill(usuario);
  await pagina.getByLabel("Contraseña", { exact: true }).fill(clave);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(destino);
}

/** El cartel que dice cómo salió lo último que se hizo. */
export async function avisa(pagina: Page, texto: string | RegExp) {
  await expect(pagina.locator(".aviso")).toHaveText(texto);
}

export const ventana = (pagina: Page): Locator => pagina.getByRole("dialog").last();
export const tarjeta = (pagina: Page | Locator, texto: string | RegExp): Locator => pagina.locator(".tarjeta", { hasText: texto });
export const panel = (pagina: Page, titulo: string): Locator => pagina.locator(".panel", { has: pagina.getByRole("heading", { name: titulo, exact: true, level: 2 }) });

export { expect };
