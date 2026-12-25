import { crearPersona, entrar, expect, INICIO, test } from "./util";

const TODOS = ["GRUPOS", "BANCO", "ASISTENCIA", "MIEMBROS", "NOTAS", "CUENTAS"];

test("se recorre toda la app desde el menú sin recargar la página, y se puede volver", async ({ page, isMobile }) => {
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: TODOS }));
  // Si la página se recarga, esta marca se pierde.
  await page.evaluate(() => document.documentElement.setAttribute("data-sin-recargar", ""));
  const menu = page.getByRole("navigation", { name: "Secciones" });
  const titulo = page.getByRole("heading", { level: 1 });

  // En el teléfono al historial se llega desde Mi cuenta y las guías están arriba. En la computadora, Mi cuenta está en el menú del nombre.
  for (const nombre of ["SoftReserve", "Banco", "Miembros", ...(isMobile ? ["Mi cuenta"] : ["Historial", "Guías"])]) {
    await menu.getByRole("link", { name: nombre }).click();
    await expect(titulo).toHaveText(nombre);
    await expect(page).toHaveTitle(new RegExp(nombre));
    await expect(menu.locator("[aria-current]").filter({ visible: true })).toHaveText(nombre);
    await expect(menu).toBeInViewport({ ratio: 1 });
  }
  if (isMobile) {
    await expect(menu.getByRole("link", { name: "Guías" })).toBeHidden();
    const guias = page.getByRole("banner").getByRole("link", { name: "Guías" });
    await guias.click();
    await expect(titulo).toHaveText("Guías");
    await expect(guias).toHaveAttribute("aria-current", "page");
    await expect(guias).toBeInViewport({ ratio: 1 });
    expect((await guias.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }

  for (const [seccion, partes] of Object.entries({ Banco: ["Mis pedidos", "Movimientos", "Por resolver", "Actualizar", "Qué hay"], Miembros: ["Altas y bajas", "Cuentas y permisos", "La guild"] })) {
    await menu.getByRole("link", { name: seccion }).click();
    for (const parte of partes) {
      await page.locator(".partes").getByRole("link", { name: parte }).click();
      await expect(page.locator(".partes [aria-current]")).toContainText(parte);
      await expect(titulo).toHaveText(seccion);
    }
  }

  await page.goBack();
  await expect(page).toHaveURL(/\/miembros\/cuentas$/);
  await expect(page.locator(".partes [aria-current]")).toContainText("Cuentas y permisos");
  await page.goForward();
  await expect(page).toHaveURL(/\/miembros$/);
  await page.getByRole("link", { name: "Forjados en Azeroth" }).click();
  await expect(page).toHaveURL(INICIO);
  await expect(menu.locator("[aria-current]").filter({ visible: true })).toHaveText("Inicio");
  await expect(page.locator("html[data-sin-recargar]")).toHaveCount(1);
});

test("en el teléfono, el menú queda abajo y a mano mientras se baja por la página", async ({ page, isMobile }) => {
  test.skip(!isMobile, "En la computadora el menú va arriba.");
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: TODOS }));
  await page.goto("/miembros");
  const menu = page.getByRole("navigation", { name: "Secciones" });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const caja = (await menu.boundingBox())!;
  expect(Math.round(caja.y + caja.height)).toBe(page.viewportSize()!.height);
  const toques = await menu.getByRole("link").evaluateAll((links) => links.map((uno) => uno.getBoundingClientRect()).filter(({ width }) => width > 0).map(({ width, height }) => Math.min(width, height)));
  expect(toques).toHaveLength(6);
  expect(Math.min(...toques)).toBeGreaterThanOrEqual(44);
  await menu.getByRole("link", { name: "Banco" }).tap();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Banco");
  // Al llegar a otra página se ve desde arriba.
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
