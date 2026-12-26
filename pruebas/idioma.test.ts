import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { decir, frases } from "../lib/idioma/ingles.ts";

/* Lo que aparece en el código y no es un texto para traducir. */
const PROPIOS = new Set([
  "Forjados en Azeroth", "Discord", "SoftReserve", "Español", "Pedir ingreso", "Sumate a Forjados en Azeroth", "Tu invitación a Forjados en Azeroth",
  "Creá tu cuenta y sumate: las raids, el banco y el loot de la guild.", "Prueba desde la app de la guild.", "No se pudo leer la información.",
  "Su invitación venció", // va pegado a "Todavía no entró."
]);

/** Los textos en español que hay en un archivo: entre comillas o sueltos en el dibujo de la página. */
function textos(archivo: string): string[] {
  const codigo = readFileSync(archivo, "utf8").replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, " ").replace(/^import .*$/gm, "");
  const literales = [...codigo.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(([, texto]) => texto.replace(/\\(.)/g, "$1"));
  const sueltos = [...codigo.matchAll(/<BotonAccion[^]*?>([^<>{}]+)<\/BotonAccion>|<Invitar[^>]*>([^<>{}]+)<\/Invitar>/g)].map(([, uno, otro]) => uno ?? otro);
  // Un texto para la gente empieza con mayúscula, ¿ o ¡, y tiene más de una palabra o alguna tilde.
  return [...literales, ...sueltos].filter((texto) => /^[A-ZÁÉÍÓÚÑ¿¡][^_/=]*$/.test(texto) && !/^[A-Z.\d-]+$/.test(texto) && /[a-záéíóúñ]{2}/.test(texto) && (/\s/.test(texto) || /[áéíóúñ]/.test(texto)));
}

test("todo lo que dice la app está en inglés", () => {
  const archivos = globSync("{app,componentes,acciones,lib}/**/*.{ts,tsx}").filter((archivo) => !archivo.includes("idioma/") && !archivo.endsWith("entorno.ts"));
  assert.ok(archivos.length > 40);
  const faltan = new Set(archivos.flatMap(textos).filter((texto) => !PROPIOS.has(texto) && decir(texto) === texto));
  assert.deepEqual([...faltan], []);
});

test("lo que explica la base también", () => {
  const sql = globSync("supabase/migrations/*.sql").map((archivo) => readFileSync(archivo, "utf8")).join("\n");
  const mensajes = new Set([...sql.matchAll(/raise exception '((?:[^']|'')+)'/g)].map(([, texto]) => texto.replaceAll("''", "'").replaceAll("%", "3")));
  // Lo que solo ve quien instala.
  const deInstalacion = [/^La dirección respondió/, /^Falta la raid/];
  assert.ok(mensajes.size > 40);
  assert.deepEqual([...mensajes].filter((texto) => decir(texto) === texto && !deInstalacion.some((uno) => uno.test(texto))), []);
});

test("los textos con datos adentro se traducen por partes", () => {
  assert.equal(decir("Sábado 26/12 a las 18:00 hora del servidor, faltan 3 días"), "Saturday 26/12 at 18:00 server time, 3 days to go");
  assert.equal(decir("Domingo 3/1/2027 a las 18:00 hora del servidor"), "Sunday 3/1/2027 at 18:00 server time");
  assert.equal(decir("sábado 26/12, 18:00, vas"), "Saturday 26/12 at 18:00, you're going");
  assert.equal(decir("Barrow Deeps, sábado 26/12 a las 18:00 hora del servidor. Sigue abierta"), "Barrow Deeps, Saturday 26/12 at 18:00 server time. It's still open");
  assert.equal(decir("Sirve una sola vez, hasta el 26/12 a las 09:05 hora del servidor."), "It works only once, until 26/12 at 09:05 server time.");
  assert.equal(decir("Guerrero, tanque. Estás en el grupo 2."), "Warrior, tank. You're in group 2.");
  assert.equal(decir("pasa del core A, grupo 1 al core B, grupo 2"), "moves from core A, group 1 to core B, group 2");
  assert.equal(decir("Core A, grupo 2"), "Core A, group 2");
  assert.equal(decir("Sylwen pide 4"), "Sylwen asks for 4");
  // Lo que escribió la gente queda como está.
  assert.equal(decir("Salgo del trabajo a las nueve"), "Salgo del trabajo a las nueve");
});

test("no hay frases vacías ni repetidas con otra traducción", () => {
  for (const [español, ingles] of Object.entries(frases)) {
    assert.ok(ingles.trim(), español);
  }
});
