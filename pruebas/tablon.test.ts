import assert from "node:assert/strict";
import { test } from "node:test";
import { repartir } from "../lib/tablon.ts";

test("las hojas del tablón se reparten parejas y en orden", () => {
  // La raid sola, o con poco: todo a la izquierda, y las solicitudes tienen su columna.
  assert.equal(repartir([510], 160), 1);
  assert.equal(repartir([510, 215], 230), 2);
  assert.equal(repartir([510, 215, 215], 520), 3);
  // Un officer con varias cosas: las últimas van debajo de sus solicitudes, que son cortas.
  assert.equal(repartir([510, 215, 385, 215, 190], 235), 3);
  // Si las solicitudes son largas, no se les suma nada.
  assert.equal(repartir([510, 215, 385, 215, 190], 800), 5);
  // La primera queda siempre donde está.
  assert.equal(repartir([900], 0), 1);
});
