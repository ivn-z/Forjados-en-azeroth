import { avisa, crearPersona, entrar, expect, inventarNombre, llenarBanco, panel, sql, tarjeta, test, valor, ventana } from "./util";

const hay = (item: number) => valor("select cantidad from gld_banco_stocks where gldite_id = $1", [item]);

test("alguien pide, puede cancelar, y un officer entrega o rechaza", async ({ page, otra }) => {
  const [ensueno, loto] = [await llenarBanco(10), await llenarBanco(2)];
  const raider = await crearPersona();
  await entrar(page, raider);
  await page.goto("/banco");
  await page.getByLabel("Buscar").fill(`${ensueno.nombre} en ingles`.toLowerCase());
  await expect(page.locator(".tarjetas .tarjeta")).toHaveCount(1);
  await tarjeta(page, ensueno.nombre).getByRole("button", { name: "Pedir" }).click();
  await ventana(page).getByLabel("Cuántos necesitás").fill("0");
  await ventana(page).getByRole("button", { name: "Pedir" }).click();
  await avisa(page, /número entero/);
  await ventana(page).getByLabel("Cuántos necesitás").fill("4");
  await ventana(page).getByRole("button", { name: "Pedir" }).click();
  await avisa(page, "Pedido hecho. Un officer del banco lo va a ver.");
  await page.getByLabel("Buscar").fill(loto.nombre);
  await tarjeta(page, loto.nombre).getByRole("button", { name: "Pedir" }).click();
  await ventana(page).getByRole("button", { name: "Pedir" }).click();
  await avisa(page, "Pedido hecho. Un officer del banco lo va a ver.");

  await page.goto("/banco/pedidos");
  await expect(page.locator(".lista .tarjeta")).toHaveCount(2);
  await tarjeta(page, loto.nombre).getByRole("button", { name: "Cancelar" }).click();
  await ventana(page).getByRole("button", { name: "Cancelar el pedido" }).click();
  await avisa(page, "Pedido cancelado.");
  await expect(tarjeta(page, loto.nombre)).toContainText("Cancelado");

  // El que resuelve: entrega menos de lo que se pidió.
  const suya = await otra();
  const banquero = await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] });
  await entrar(suya, banquero);
  await suya.goto("/banco/resolver");
  await tarjeta(suya, ensueno.nombre).getByRole("button", { name: "Otra opción" }).click();
  await ventana(suya).getByLabel("Cuántos entregás").fill("5");
  await ventana(suya).getByRole("button", { name: "Guardar" }).click();
  await avisa(suya, "Pidió 4: no se puede entregar más.");
  await ventana(suya).getByLabel("Cuántos entregás").fill("3");
  await ventana(suya).getByRole("button", { name: "Guardar" }).click();
  await avisa(suya, "Pedido resuelto.");
  await expect(tarjeta(suya, ensueno.nombre)).toHaveCount(0);
  expect(await hay(ensueno.id)).toBe(7);

  await sql("insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad) values ($1, $2, 2), ($1, $3, 1)", [raider.miembro, loto.id, ensueno.id]);
  await suya.reload();
  await tarjeta(suya, loto.nombre).getByRole("button", { name: "Otra opción" }).click();
  await ventana(suya).getByText("Rechazar").click();
  await expect(ventana(suya).getByLabel("Motivo")).toHaveValue(""); // no hereda la cantidad
  await ventana(suya).getByLabel("Motivo").fill("Lo guardamos para el tanque");
  await ventana(suya).getByRole("button", { name: "Guardar" }).click();
  await avisa(suya, "Pedido resuelto.");
  await tarjeta(suya, ensueno.nombre).getByRole("button", { name: "Entregar" }).click();
  await avisa(suya, "Entregado. Quedó en el registro del banco.");
  expect(await hay(ensueno.id)).toBe(6);

  await page.reload();
  await expect(tarjeta(page, "Rechazado")).toContainText("Lo guardamos para el tanque");
  await expect(tarjeta(page, "Entregado: 3")).toContainText(`Te lo dio ${banquero.nombre}`);
  await page.goto("/banco/movimientos");
  await page.getByLabel("Buscar").fill(raider.nombre);
  await expect(page.locator(".lista .tarjeta")).toHaveCount(2);
  await expect(page.locator(".lista .tarjeta").first()).toContainText(`${raider.nombre} retiró 1`);
  await page.getByLabel("Buscar").fill("nadie con este nombre");
  await expect(page.locator(".vacio")).toHaveText("No hay movimientos con eso.");
});

test("la planilla cambia muchas cantidades juntas y avisa si otro officer tocó lo mismo", async ({ page }) => {
  const [uno, otro] = [await llenarBanco(5), await llenarBanco(8)];
  const nuevo = await llenarBanco(0);
  await sql("delete from gld_banco_stocks where gldite_id = $1", [nuevo.id]);
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] }));
  await page.goto("/banco/actualizar");
  const renglon = (nombre: string) => page.locator(".renglon", { hasText: nombre });
  await renglon(uno.nombre).getByRole("button", { name: "Uno más" }).click();
  await renglon(uno.nombre).getByRole("button", { name: "Uno más" }).click();
  await expect(renglon(uno.nombre)).toContainText("había 5, sumás 2");
  await expect(page.locator(".guardar")).toContainText("1 cambio sin guardar");
  await renglon(otro.nombre).getByLabel("Cantidad").fill("3");
  await expect(renglon(otro.nombre)).toContainText("había 8, restás 5");

  // Uno que no estaba en el banco, desde el buscador.
  await page.getByLabel("Buscar un ítem").fill(nuevo.nombre);
  await page.getByRole("option", { name: nuevo.nombre }).click();
  await expect(renglon(nuevo.nombre).getByLabel("Cantidad")).toBeFocused();
  await renglon(nuevo.nombre).getByLabel("Cantidad").fill("12");
  await expect(page.locator(".guardar")).toContainText("3 cambios sin guardar");
  await page.locator(".guardar").getByRole("button", { name: "Guardar" }).click();
  await avisa(page, "Banco actualizado.");
  await expect(page.locator(".guardar")).toHaveCount(0);
  expect([await hay(uno.id), await hay(otro.id), await hay(nuevo.id)]).toEqual([7, 3, 12]);
  await expect(renglon(uno.nombre).getByLabel("Cantidad")).toHaveValue("7");

  // Mientras se edita, otro officer cambia lo mismo: no se pisa.
  await renglon(uno.nombre).getByRole("button", { name: "Uno menos" }).click();
  await sql("update gld_banco_stocks set cantidad = 1 where gldite_id = $1", [uno.id]);
  await page.locator(".guardar").getByRole("button", { name: "Guardar" }).click();
  await avisa(page, new RegExp(`^Mientras editabas cambió ${uno.nombre}: ahora hay 1\\.`));
  expect(await hay(uno.id)).toBe(1);
  await page.locator(".guardar").getByRole("button", { name: "Descartar" }).click();
  await expect(page.locator(".guardar")).toHaveCount(0);
});

test("una lista pegada se pasa a la planilla", async ({ page }) => {
  const [uno, otro] = [await llenarBanco(5), await llenarBanco(8)];
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] }));
  await page.goto("/banco/actualizar");
  await page.getByRole("button", { name: "Pegar una lista" }).click();
  await ventana(page).getByLabel("Lista", { exact: true }).fill(`${uno.nombre} en inglés x20\n${uno.nombre}, 5\nCosa que no existe x3`);
  await ventana(page).getByRole("button", { name: "Pasar a la planilla" }).click();
  await avisa(page, "No encontré estos ítems: Cosa que no existe. Agregalos desde el buscador.");
  await expect(page.locator(".renglon", { hasText: uno.nombre })).toContainText("había 5, sumás 20");
  await expect(page.locator(".renglon", { hasText: otro.nombre })).not.toHaveClass(/cambio/);
  await page.locator(".guardar").getByRole("button", { name: "Descartar" }).click();

  // Con todo el banco en la lista, lo que no figura queda en cero.
  await page.getByRole("button", { name: "Pegar una lista" }).click();
  await ventana(page).getByLabel("Lista", { exact: true }).fill(`${uno.nombre} x5`);
  await ventana(page).getByLabel("La lista tiene todo lo que hay").check();
  await ventana(page).getByRole("button", { name: "Pasar a la planilla" }).click();
  await expect(page.locator(".renglon", { hasText: otro.nombre })).toContainText("había 8, restás 8");
  await expect(page.locator(".renglon", { hasText: uno.nombre })).not.toHaveClass(/cambio/);
  await page.locator(".guardar").getByRole("button", { name: "Descartar" }).click();
});

test("un ítem que se llama igual en los dos idiomas también tiene nombre en inglés", async ({ page }) => {
  // Así viene en el archivo del catálogo: con el inglés vacío.
  const [nombre, numero] = [`Faja de ${inventarNombre()}`, 600000000 + Math.floor(Math.random() * 90000000)];
  await sql("select app.gldite_cargar($1::jsonb)", [JSON.stringify({ iconos: ["inv_belt_11"], items: [[numero, nombre, "", 3, 2, 1]] })]);
  await sql("insert into gld_banco_stocks (gldite_id, cantidad) select id, 1 from gld_items where id_juego = $1", [numero]);
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] }));
  await page.goto("/banco");
  await page.getByLabel("Nombres de los ítems").selectOption("en");
  await expect(page.locator(`.tarjeta a.item[href$="/item=${numero}"]`)).toHaveText(nombre);
  await page.goto("/banco/actualizar");
  await expect(page.locator(".renglon", { hasText: nombre })).toHaveCount(1);
  // Ninguno queda en blanco.
  expect((await page.locator(".renglon .item").allTextContents()).filter((texto) => !texto.trim())).toEqual([]);
});

test("sin el permiso del banco no se resuelve ni se actualiza", async ({ page }) => {
  await entrar(page, await crearPersona());
  await page.goto("/banco");
  await expect(page.locator(".partes li")).toHaveCount(3);
  for (const ruta of ["/banco/resolver", "/banco/actualizar", "/raid/grupos", "/raid/asistencia", "/miembros/altas", "/miembros/cuentas"]) {
    await page.goto(ruta);
    await expect(page).toHaveURL(/\/sin-permiso$/);
  }
  await expect(panel(page, "Pedidos por resolver")).toHaveCount(0);
});
