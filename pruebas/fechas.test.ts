import assert from "node:assert/strict";
import { test } from "node:test";
import { cuando, desdeCampo, dia, diaCompleto, diaYHora, falta, fecha, hace, proximaNoche, queDiaEs } from "../lib/fechas.ts";

test("las fechas se muestran con la hora de Argentina, corra donde corra", () => {
  assert.equal(cuando("2026-12-27T00:00:00+00:00"), "Sábado 26/12 a las 21:00");
  assert.equal(dia("2027-01-03T02:59:00Z"), "sábado 2/1");
  assert.equal(diaCompleto("2027-01-03T03:00:00Z"), "Domingo 3/1/2027");
  assert.equal(diaYHora("2026-12-31T12:05:00Z"), "31/12 a las 09:05");
  assert.equal(fecha("2026-10-05"), "05/10/2026");
  assert.equal(fecha("2026-10-05T02:00:00Z"), "04/10/2026");
});

test("cuánto falta se cuenta en días de acá, no en horas", () => {
  const ahora = new Date("2026-12-25T01:00:00Z"); // 24/12 a las 22
  assert.equal(falta("2026-12-25T02:00:00Z", ahora), ", es hoy");
  assert.equal(falta("2026-12-25T03:00:00Z", ahora), ", es mañana");
  assert.equal(falta("2026-12-27T00:00:00Z", ahora), ", faltan 2 días");
  assert.equal(falta("2026-12-23T00:00:00Z", ahora), "");
});

test("lo que ya se hizo se cuenta como lo cuenta la gente: hoy, ayer o el día", () => {
  const ahora = new Date("2026-12-25T01:00:00Z"); // 24/12 a las 22
  assert.equal(queDiaEs(ahora), "Jueves 24/12");
  assert.equal(hace("2026-12-24T03:00:00Z", ahora), "hoy");
  assert.equal(hace("2026-12-24T02:59:00Z", ahora), "ayer");
  assert.equal(hace("2026-12-22T15:00:00Z", ahora), "22/12");
});

test("un campo de fecha es hora de Argentina, y se propone la próxima noche", () => {
  assert.equal(desdeCampo("2026-12-26T21:00"), "2026-12-26T21:00:00-03:00");
  assert.equal(desdeCampo("mañana"), null);
  assert.equal(proximaNoche(new Date("2026-12-24T15:00:00Z")), "2026-12-24T21:00");
  assert.equal(proximaNoche(new Date("2026-12-25T01:00:00Z")), "2026-12-25T21:00");
});
