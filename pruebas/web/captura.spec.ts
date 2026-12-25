import { readFileSync } from "node:fs";
import { avisa, crearPersona, entrar, expect, leerGm, llenarBanco, panel, sql, tarjeta, test, valor, ventana } from "./util";

const AHORA = () => Math.floor(Date.now() / 1000);
const hay = (item: number) => valor("select cantidad from gld_banco_stocks where gldite_id = $1", [item]);

type Pestania = [nombre: string, casillas: [numero: number, cantidad: number][] | null];

/** Lo que copia el addon. Una pestaña con null en lugar de la lista es una que no se leyó. */
function captura(pestanias: Pestania[], { hora = AHORA() - 60, hermandad = "Forjados en Azeroth", items = {} } = {}): string {
  return `ForjadosSync:${JSON.stringify({
    esquema: 1, version: "1.0.0", hermandad, reino: "", personaje: "Dromek", hora, total: pestanias.length,
    pestanias: pestanias.map(([nombre, casillas], indice) => ({ n: indice + 1, nombre, ...(casillas && { hora, casillas: casillas.map(([id, cantidad], lugar) => [lugar + 1, id, cantidad]) }) })),
    items,
  })}`;
}

/** Un ítem en el banco, con su número del juego. */
async function llenarConNumero(cantidad: number) {
  const item = await llenarBanco(cantidad);
  const numero = 800000000 + item.id;
  await sql("update gld_items set id_juego = $2 where id = $1", [item.id, numero]);
  return { ...item, numero };
}

test.beforeEach(async () => {
  await sql("delete from gld_banco_casillas");
  await sql("delete from gld_banco_pestanias");
  await sql("delete from gld_banco_capturas");
  await sql("update gld_banco_stocks set cantidad = 0 where cantidad > 0");
});

test("el banco del juego se trae con lo que copia el addon", async ({ page }) => {
  const [pocion, loto, vieja] = [await llenarConNumero(20), await llenarConNumero(1), await llenarConNumero(5)];
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] }));
  await page.goto("/banco/actualizar");
  const suyo = panel(page, "Traer el banco del juego");

  const espera = page.waitForEvent("download");
  await suyo.getByRole("link", { name: "Bajar el addon" }).click();
  const bajada = await espera;
  expect(bajada.suggestedFilename()).toBe("ForjadosSync.zip");
  expect(readFileSync(await bajada.path()).toString("latin1")).toContain("ForjadosSync/ForjadosSync.toc");

  // Lo que no es del addon, o llegó cortado, se explica.
  await suyo.getByRole("button", { name: "Pegar la captura" }).click();
  await expect(ventana(page).getByRole("button", { name: "Revisar" })).toBeDisabled();
  await ventana(page).getByLabel("Lo que copiaste del addon").fill("Loto negro x3");
  await ventana(page).getByRole("button", { name: "Revisar" }).click();
  await avisa(page, /^Eso no es lo que copia el addon/);
  const primera = captura([["Pociones", [[pocion.numero, 8], [pocion.numero, 4], [loto.numero, 3]]], ["Officers", null]], { hora: AHORA() - 600 });
  await ventana(page).getByLabel("Lo que copiaste del addon").fill(primera.slice(0, 120));
  await ventana(page).getByRole("button", { name: "Revisar" }).click();
  await avisa(page, /^El texto está cortado/);

  // Con una pestaña sin leer, lo que baja queda sin tilde: lo que falta puede estar ahí.
  await ventana(page).getByLabel("Lo que copiaste del addon").fill(primera);
  await ventana(page).getByRole("button", { name: "Revisar" }).click();
  await expect(ventana(page)).toContainText("Falta leer una pestaña.");
  await expect(ventana(page).locator(".renglon", { hasText: pocion.nombre })).toContainText("Había 20, hay 12. Puede haber más en lo que falta leer.");
  await expect(ventana(page).getByRole("checkbox")).not.toBeChecked();
  await ventana(page).getByRole("button", { name: "Importar 1 cambio" }).click();
  await avisa(page, "Listo: cambió 1 ítem.");
  await expect(ventana(page)).toHaveCount(0);
  expect([await hay(pocion.id), await hay(loto.id), await hay(vieja.id)]).toEqual([20, 3, 5]);
  await expect(suyo.locator(".pestanias li")).toHaveText([/Pociones.*con Dromek/, /OfficersSin leer/]);

  // El archivo que deja el juego sirve igual. Ya están todas: el banco queda como en el juego, salvo lo que se deje.
  const desconocido = 700000000 + loto.id;
  const segunda = captura([["Pociones", [[pocion.numero, 12]]], ["Officers", [[loto.numero, 3], [desconocido, 7]]]], { items: { [desconocido]: ["Algo que solo está en el juego", 4, 1], [loto.numero]: [loto.nombre, 4, 1] } });
  await suyo.getByRole("button", { name: "Pegar la captura" }).click();
  await ventana(page).locator("input[type=file]").setInputFiles({ name: "ForjadosSync.lua", mimeType: "text/plain", buffer: Buffer.from(`\nForjadosSyncDB = {\n\t["texto"] = ${JSON.stringify(segunda)},\n}\n`) });
  await expect(ventana(page).getByRole("button", { name: "Importar 3 cambios" })).toBeVisible();
  await expect(ventana(page)).not.toContainText("Falta leer");
  await expect(ventana(page).locator(".renglon", { hasText: "Algo que solo está en el juego" })).toContainText("Nuevo: 7");
  await expect(ventana(page).locator(".renglon", { hasText: vieja.nombre })).toContainText("Había 5, no queda ninguno");
  await ventana(page).getByRole("checkbox", { name: vieja.nombre }).uncheck();
  await ventana(page).getByRole("button", { name: "Importar 2 cambios" }).click();
  await avisa(page, "Listo: cambiaron 2 ítems.");
  expect([await hay(pocion.id), await hay(loto.id), await hay(vieja.id)]).toEqual([12, 3, 5]);
  // De ese no cambió la cantidad, pero en el juego es épico y en el catálogo figuraba raro.
  await expect(page.locator(".renglon", { hasText: loto.nombre }).locator(".item")).toHaveAttribute("data-calidad", "EPICO");

  // Repetirla no hace nada, y pegarla en la ventana de las listas lleva al mismo lugar.
  await page.getByRole("button", { name: "Pegar una lista" }).click();
  await ventana(page).getByLabel("Lista", { exact: true }).fill(segunda);
  await ventana(page).getByRole("button", { name: "Pasar a la planilla" }).click();
  await expect(ventana(page).getByLabel("Lo que copiaste del addon")).toHaveValue(segunda);
  await ventana(page).getByRole("button", { name: "Revisar" }).click();
  await expect(ventana(page)).toContainText("Esta captura no trae nada más nuevo que lo que ya está.");
  await expect(ventana(page).getByRole("button", { name: /Importar|Anotar/ })).toHaveCount(0);
  await ventana(page).locator(".ventana-pie").getByRole("button", { name: "Cerrar" }).click();

  // La guild ve en qué pestaña está cada cosa y cuándo se leyó.
  await page.goto("/banco");
  await expect(page.locator(".credito")).toContainText("Leído en el juego el");
  await expect(tarjeta(page, loto.nombre)).toContainText("Materiales, pestaña Officers");
  await page.getByLabel("Pestaña en el juego").selectOption({ label: "Officers" });
  await expect(page.locator(".tarjetas .tarjeta")).toHaveCount(2);
  await expect(tarjeta(page, pocion.nombre)).toHaveCount(0);
  await page.goto("/banco/movimientos");
  await page.getByLabel("Buscar").fill(pocion.nombre);
  await expect(page.locator(".lista .tarjeta").first()).toContainText("Recuento: 8 menos");
});

test("si alguien mueve el banco mientras se revisa, se muestra de nuevo", async ({ page }) => {
  const suyo = await llenarConNumero(10);
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] }));
  await page.goto("/banco/actualizar");
  await page.getByRole("button", { name: "Pegar la captura" }).click();
  await ventana(page).getByLabel("Lo que copiaste del addon").fill(captura([["A", [[suyo.numero, 4]]]]));
  await ventana(page).getByRole("button", { name: "Revisar" }).click();
  await expect(ventana(page).locator(".renglon")).toContainText("Había 10, hay 4");
  await sql("update gld_banco_stocks set cantidad = 9 where gldite_id = $1", [suyo.id]);
  await ventana(page).getByRole("button", { name: "Importar 1 cambio" }).click();
  await avisa(page, "Mientras la revisabas cambió el banco. Volvé a revisarla.");
  await expect(ventana(page).locator(".renglon")).toContainText("Había 9, hay 4");
  await ventana(page).getByRole("button", { name: "Importar 1 cambio" }).click();
  await avisa(page, "Listo: cambió 1 ítem.");
  expect(await hay(suyo.id)).toBe(4);
});

test("una captura de otra guild la acepta solo el GM", async ({ page, otra }) => {
  const ajena = captura([["A", []]], { hermandad: "Otra guild" });
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] }));
  const suya = await otra();
  await entrar(suya, leerGm());
  for (const pagina of [page, suya]) {
    await pagina.goto("/banco/actualizar");
    await pagina.getByRole("button", { name: "Pegar la captura" }).click();
    await ventana(pagina).getByLabel("Lo que copiaste del addon").fill(ajena);
    await ventana(pagina).getByRole("button", { name: "Revisar" }).click();
    await expect(ventana(pagina)).toContainText("Esta captura es de «Otra guild», no de Forjados en Azeroth.");
    await expect(ventana(pagina).getByRole("button", { name: /Importar|Anotar/ })).toHaveCount(0);
  }
  await expect(ventana(page).getByRole("checkbox")).toHaveCount(0);
  await ventana(suya).getByLabel("Es nuestra guild: en el juego se llama así").check();
  await ventana(suya).getByRole("button", { name: "Anotar la lectura" }).click();
  await avisa(suya, "Listo: el banco ya estaba igual al del juego.");
});
