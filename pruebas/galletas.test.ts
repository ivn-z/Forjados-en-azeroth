import assert from "node:assert/strict";
import { test } from "node:test";
import { leerGuias, sumarGuia } from "../lib/galletas.ts";

const HORA = 1_766_678_400_000;

test("se acuerda de las tres últimas guías, la más nueva primero y sin repetir", () => {
  let galleta: string | undefined;
  for (const [vez, id] of [4, 8, 15, 8, 16].entries()) {
    galleta = sumarGuia(galleta, id, HORA + vez * 1000);
  }
  assert.equal(galleta, "16.1766678404-8.1766678403-15.1766678402");
  assert.deepEqual(leerGuias(galleta), [{ id: 16, cuando: HORA + 4000 }, { id: 8, cuando: HORA + 3000 }, { id: 15, cuando: HORA + 2000 }]);
});

test("lo que no se entiende se pasa por alto: la galleta la puede tocar cualquiera", () => {
  assert.deepEqual(leerGuias(undefined), []);
  assert.deepEqual(leerGuias(""), []);
  assert.deepEqual(leerGuias("hola-7.x-9-.5-12345678901.1-3.1766678400"), [{ id: 3, cuando: HORA }]);
});
