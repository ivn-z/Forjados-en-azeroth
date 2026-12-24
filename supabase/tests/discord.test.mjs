import assert from "node:assert/strict";
import { test } from "node:test";
import { enLaBase } from "./util.mjs";

const WEBHOOK = "https://discord.com/api/webhooks/123456789012345678/clave-de-prueba_abc";

/* En las pruebas la extensión http es una de mentira, que anota lo que se quiso mandar (entorno.sql). */
const sinMentira = async (base) => !(await base.valor("select to_regclass('extensions.enviados') is not null"));

test("el mensaje sale de la base, y la dirección del canal no se vuelve a mostrar", enLaBase(async (base) => {
  if (await sinMentira(base)) {
    return;
  }
  const gm = await base.crear({ rango: "GM" });
  await base.falla(() => base.llamar(gm, "discord_conectar", { p_url: "https://example.com/api/webhooks/1/x" }), "P0001");
  await base.llamar(gm, "discord_conectar", { p_url: WEBHOOK });
  const mensaje = "Grupo 1: \"Sylwen\", Ñandú\n@everyone \\o/";
  assert.equal(await base.llamar(gm, "discord_publicar", { p_mensaje: mensaje }), null);
  const [enviado] = await base.filas("select uri, content from extensions.enviados order by id desc limit 1");
  assert.ok(enviado.uri.startsWith(WEBHOOK));
  assert.equal(enviado.content.content, mensaje);
  // Nadie recibe una mención que no se pidió.
  assert.deepEqual(enviado.content.allowed_mentions, { parse: [] });
  assert.ok(!JSON.stringify(await base.llamar(gm, "pagina_cuentas")).includes("clave-de-prueba"));
}));

test("si Discord falla, lo dice y no rompe nada", enLaBase(async (base) => {
  if (await sinMentira(base)) {
    return;
  }
  const gm = await base.crear({ rango: "GM" });
  await base.llamar(gm, "discord_conectar", { p_url: WEBHOOK });
  await base.filas("select set_config('prueba.http', '404', true)");
  assert.match(await base.llamar(gm, "discord_publicar", { p_mensaje: "hola" }), /^Discord no aceptó el mensaje \(código 404\)/);
  await base.filas("select set_config('prueba.http', '-1', true)");
  assert.match(await base.llamar(gm, "discord_publicar", { p_mensaje: "hola" }), /^No se pudo llegar a Discord/);
}));
