import assert from "node:assert/strict";
import { test } from "node:test";
import { cuando, cuandoFue, desdeCampo, dia, diaConHora, diaYHora, falta, fecha, proximaNoche, queDiaEs, queHoraEs } from "../lib/fechas.ts";

test("las fechas se muestran en la hora del servidor del juego, corra donde corra", () => {
  assert.equal(cuando("2026-12-27T00:00:00+00:00"), "Sábado 26/12 a las 18:00 hora del servidor");
  assert.equal(diaConHora("2026-12-27T00:00:00Z"), "sábado 26/12, 18:00");
  assert.equal(dia("2027-01-03T05:59:00Z"), "sábado 2/1");
  assert.equal(cuandoFue("2027-01-03T06:00:00Z"), "Domingo 3/1/2027 a las 00:00 hora del servidor");
  assert.equal(diaYHora("2026-12-31T15:05:00Z"), "31/12 a las 09:05 hora del servidor");
  assert.equal(fecha("2026-10-05"), "05/10/2026");
  assert.equal(fecha("2026-10-05T04:00:00Z"), "04/10/2026");
  // Lo que marcaba el reloj del juego en ese momento.
  assert.equal(queHoraEs(new Date("2026-12-25T23:46:00Z")), "17:46");
  // En verano allá adelantan el reloj.
  assert.equal(cuando("2027-07-04T00:00:00Z"), "Sábado 3/7 a las 19:00 hora del servidor");
});

test("cuánto falta se cuenta en días del servidor, no en horas", () => {
  const ahora = new Date("2026-12-25T04:00:00Z"); // 24/12 a las 22
  assert.equal(falta("2026-12-25T05:00:00Z", ahora), ", es hoy");
  assert.equal(falta("2026-12-25T06:00:00Z", ahora), ", es mañana");
  assert.equal(falta("2026-12-27T00:00:00Z", ahora), ", faltan 2 días");
  assert.equal(falta("2026-12-23T00:00:00Z", ahora), "");
  assert.equal(queDiaEs(ahora), "Jueves 24/12");
});

test("un campo de fecha es hora del servidor, en invierno y en verano", () => {
  for (const [escrita, guardada] of [
    ["2026-12-26T18:00", "2026-12-27T00:00"], ["2027-07-03T18:00", "2027-07-03T23:00"],
    // El 14 de marzo, a las dos, el reloj salta a las tres. El 7 de noviembre vuelve atrás.
    ["2027-03-14T01:30", "2027-03-14T07:30"], ["2027-03-14T03:30", "2027-03-14T08:30"], ["2027-11-07T00:30", "2027-11-07T05:30"], ["2027-11-07T03:00", "2027-11-07T09:00"],
  ]) {
    assert.equal(desdeCampo(escrita), `${guardada}:00.000Z`);
    assert.ok(cuando(desdeCampo(escrita)!).includes(` a las ${escrita.slice(11)} `), escrita);
  }
  for (const invalida of ["mañana", "", "2026-13-01T18:00", "2026-12-26"]) {
    assert.equal(desdeCampo(invalida), null, invalida);
  }
  // Quien escribe el año con dos cifras llega hasta la base, que le dice que ese día ya pasó.
  assert.match(desdeCampo("0026-12-26T18:00")!, /^0026-12-2/);
});

test("se propone la próxima noche", () => {
  assert.equal(proximaNoche(new Date("2026-12-24T23:59:00Z")), "2026-12-24T18:00");
  assert.equal(proximaNoche(new Date("2026-12-25T00:00:00Z")), "2026-12-25T18:00");
});
