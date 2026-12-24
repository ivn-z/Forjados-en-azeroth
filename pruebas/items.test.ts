import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { leerLista, nombreDeIcono, numeroDeItem } from "../lib/items.ts";

const leer = (texto: string) => leerLista(texto).map(({ id, nombre, cantidad }) => ({ ...(id ? { id } : {}), nombre, cantidad }));

test("entiende las listas que copian los addons", () => {
  assert.deepEqual(leer("13444, Major Mana Potion, 20"), [{ id: 13444, nombre: "Major Mana Potion", cantidad: 20 }]);
  assert.deepEqual(leer("Major Mana Potion x20\n20x Dreamfoil\nBlack Lotus (4)\nHojasueño: 7"), [
    { nombre: "Major Mana Potion", cantidad: 20 }, { nombre: "Dreamfoil", cantidad: 20 }, { nombre: "Black Lotus", cantidad: 4 }, { nombre: "Hojasueño", cantidad: 7 },
  ]);
  assert.deepEqual(leer("|cffffffff|Hitem:13444::::::::60:::::|h[Major Mana Potion]|h|r x5"), [{ id: 13444, nombre: "Major Mana Potion", cantidad: 5 }]);
  assert.deepEqual(leer("https://www.wowhead.com/forever/item=19019/thunderfury"), [{ id: 19019, nombre: "Ítem 19019", cantidad: 1 }]);
  assert.deepEqual(leer("\"Black Lotus\",\"4\""), [{ nombre: "Black Lotus", cantidad: 4 }]);
  assert.deepEqual(leer("Micro Matrix, 5\nOnyx x3\nFel Wax x 2\nVortex (x4)\nDreamfoil - x 6"), [
    { nombre: "Micro Matrix", cantidad: 5 }, { nombre: "Onyx", cantidad: 3 }, { nombre: "Fel Wax", cantidad: 2 }, { nombre: "Vortex", cantidad: 4 }, { nombre: "Dreamfoil", cantidad: 6 },
  ]);
});

test("lo que no es un ítem con su cantidad no cuenta", () => {
  assert.deepEqual(leer("Banco de la guild\n\n---\nsolo texto"), []);
});

test("reconoce un número o un link de Wowhead", () => {
  assert.equal(numeroDeItem("https://www.wowhead.com/forever/mx/item=19019/trueno-furioso"), 19019);
  assert.equal(numeroDeItem("19019"), 19019);
  assert.equal(numeroDeItem("Poción 12"), null);
  assert.equal(nombreDeIcono("https://wow.zamimg.com/images/wow/icons/large/inv_sword_39.jpg"), "inv_sword_39");
  assert.equal(nombreDeIcono(null), null);
});

test("el catálogo está completo y bien formado", () => {
  const { iconos, items } = JSON.parse(readFileSync("public/datos/items.json", "utf8")) as { iconos: string[]; items: [number, string, string, number, number, number][] };
  assert.ok(items.length > 20000);
  assert.equal(new Set(items.map(([numero]) => numero)).size, items.length);
  assert.ok(items.every(([numero, nombre, , calidad, tipo, icono]) => numero > 0 && nombre && calidad >= 0 && calidad <= 5 && tipo >= 0 && tipo <= 3 && icono >= 0 && icono <= iconos.length));
});
