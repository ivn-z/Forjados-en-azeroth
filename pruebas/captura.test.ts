import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { esDelAddon, leerCaptura } from "../lib/captura.ts";
import { decir } from "../lib/idioma/ingles.ts";
import { comoSeLeyo, dondeEsta, lecturaCorta, ultimaLectura } from "../lib/pestanias.ts";

/* El archivo que deja el juego en WTF. Lo escribe el addon de verdad, contra un cliente simulado (addon/pruebas). */
const archivo = readFileSync("addon/pruebas/ForjadosSync.lua", "utf8");

test("lee el archivo que guarda el juego, con comillas, barras y tildes en los nombres", () => {
  const captura = leerCaptura(archivo)!;
  assert.deepEqual([captura.esquema, captura.version, captura.hermandad, captura.personaje, captura.total], [1, "1.0.0", "Forjados en Azeroth", "Dromek", 4]);
  assert.deepEqual(captura.pestanias.map(({ nombre }) => nombre), ["Pociones", "Materiales", "", 'La "caja" \\ fuerte']);
  assert.deepEqual(captura.pestanias[0].casillas, [[1, 13444, 20], [2, 13444, 5], [98, 13468, 3]]);
  assert.deepEqual(captura.pestanias[2].casillas, [], "la vacía se leyó");
  assert.equal(captura.pestanias[3].casillas, undefined, "la que no se pudo ver, no");
  assert.deepEqual(captura.items["13444"].slice(0, 2), ["Poción de maná sublime", 1]);
});

test("el texto que se copia en el juego dice lo mismo, aunque traiga algo alrededor", () => {
  const captura = leerCaptura(archivo)!;
  const texto = `ForjadosSync:${JSON.stringify(captura, null, 1)}`;
  assert.deepEqual(leerCaptura(texto), captura);
  assert.deepEqual(leerCaptura(`  Mirá el banco:\r\n${texto.replaceAll("\n", "\r\n")}\r\n\r\n`), captura);
});

test("un texto cortado o de otra cosa no es una captura", () => {
  const texto = `ForjadosSync:${JSON.stringify(leerCaptura(archivo))}`;
  assert.equal(leerCaptura(texto.slice(0, 200)), null);
  assert.equal(esDelAddon(texto.slice(0, 200)), true);
  for (const otro of ["", "Loto negro, 3", "ForjadosSync:", "ForjadosSync:{}", "ForjadosSync:[1]"]) {
    assert.equal(leerCaptura(otro), null, otro);
  }
  assert.equal(esDelAddon("Loto negro, 3"), false);
});

test("si el archivo tiene varias guilds, va la nuestra; si no está, la última que se leyó", () => {
  const una = (hermandad: string, hora: number) => `["texto"] = ${JSON.stringify(`ForjadosSync:${JSON.stringify({ esquema: 1, hermandad, hora, pestanias: [] })}`)},`;
  const deVarias = (...cuales: string[]) => leerCaptura(`ForjadosSyncDB = {\n${cuales.join("\n")}\n}`)?.hermandad;
  assert.equal(deVarias(una("Otra", 900), una("Forjados En Azeroth", 100), una("Tercera", 500)), "Forjados En Azeroth");
  assert.equal(deVarias(una("Vieja", 100), una("Nueva", 900)), "Nueva");
});

test("dice cuándo se leyó, en los dos idiomas", () => {
  const pestanias = [{ leida_el: "2026-12-24T01:00:00Z", personaje: "Uno" }, { leida_el: null, personaje: null }, { leida_el: "2026-12-25T00:40:00Z", personaje: "Dromek" }];
  const ultima = ultimaLectura(pestanias)!;
  assert.equal(comoSeLeyo(ultima), "Leído en el juego el jueves 24/12 a las 18:40 hora del servidor con Dromek.");
  assert.equal(decir(comoSeLeyo(ultima)), "Read in the game on Thursday 24/12 at 18:40 server time with Dromek.");
  assert.equal(lecturaCorta(ultima), "24/12 a las 18:40 hora del servidor, con Dromek");
  assert.equal(decir(lecturaCorta(ultima)), "24/12 at 18:40 server time, with Dromek");
  assert.equal(ultimaLectura([pestanias[1]]), undefined);
  for (const texto of ["Pestaña 3", "Esta captura es de «Otra guild», no de Forjados en Azeroth.", "Faltan leer 2 pestañas. Lo que no está en las otras queda como estaba.", "Nuevo: 5", "Había 5, no queda ninguno", "Había 5, hay 9", "Importar 12 cambios", "Listo: cambiaron 12 ítems.",
    "Después de esa lectura se anotó 1 entrega o depósito en la web. Si ya los moviste en el juego, leé el banco de nuevo.", "Después de esa lectura se anotaron 3 entregas o depósitos en la web. Si ya los moviste en el juego, leé el banco de nuevo."]) {
    assert.notEqual(decir(texto), texto, texto);
  }
});

test("dice en qué pestañas está cada ítem", () => {
  const una = (numero: number, nombre: string | null, ...items: number[]) => ({ numero, nombre, leida_el: null, personaje: null, items: Object.fromEntries(items.map((id) => [id, 1])) });
  const pestanias = [una(1, "Pociones", 5, 6), una(2, "Frascos", 6), una(3, null, 6, 7)];
  assert.deepEqual([5, 6, 7, 8].map((id) => dondeEsta(id, pestanias)), ["pestaña Pociones", "pestañas Pociones, Frascos, 3", "pestaña 3", ""]);
  assert.deepEqual([5, 6].map((id) => decir(dondeEsta(id, pestanias))), ["tab Pociones", "tabs Pociones, Frascos, 3"]);
});
