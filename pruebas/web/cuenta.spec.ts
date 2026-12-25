import { APELLIDO, avisa, crearPersona, entrar, expect, inventarClave, panel, sql, tarjeta, test, ventana } from "./util";

test("cada uno maneja sus personajes", async ({ page }) => {
  const persona = await crearPersona();
  const otro = `${persona.nombre}alt`;
  await entrar(page, persona);
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Agregar un personaje" }).click();
  await ventana(page).getByLabel("Nombre").fill(otro.toLowerCase());
  await ventana(page).getByLabel("Apellido").fill(APELLIDO);
  await ventana(page).getByText("Cazador").click();
  await ventana(page).getByText("DPS").click();
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await avisa(page, "Personaje guardado.");
  await tarjeta(page, otro).getByRole("button", { name: "Editar" }).click();
  await expect(ventana(page).getByRole("radio", { name: "Cazador" })).toBeChecked();
  await ventana(page).getByText("Druida").click();
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await expect(tarjeta(page, otro)).toContainText("Druida, DPS");
  await tarjeta(page, otro).getByRole("button", { name: "Usar como principal" }).click();
  await avisa(page, "Listo: ahora es tu personaje principal.");
  await expect(tarjeta(page, otro).locator(".marca")).toHaveText("Principal");
  await tarjeta(page, "Alt").getByRole("button", { name: "Quitar" }).click();
  await ventana(page).getByRole("button", { name: "Quitar" }).click();
  await avisa(page, "Personaje quitado.");
  await expect(panel(page, "Mis personajes").locator(".tarjeta")).toHaveCount(1);
});

test("cambiar la contraseña cierra las otras sesiones y deja esta", async ({ page, otra }) => {
  const persona = await crearPersona();
  const vieja = await otra();
  await entrar(vieja, persona);
  await entrar(page, persona);
  await page.goto("/cuenta");
  const nueva = inventarClave();
  await page.getByRole("button", { name: "Cambiar la contraseña" }).click();
  await ventana(page).getByLabel("Contraseña actual").fill(inventarClave());
  await ventana(page).getByLabel("Contraseña nueva").fill(nueva);
  await ventana(page).getByLabel("Repetila").fill(nueva);
  await ventana(page).getByRole("button", { name: "Cambiar" }).click();
  await avisa(page, "La contraseña actual no es correcta.");
  await ventana(page).getByLabel("Contraseña actual").fill(persona.clave);
  await ventana(page).getByRole("button", { name: "Cambiar" }).click();
  await avisa(page, /^Contraseña cambiada/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mi cuenta");
  await vieja.reload();
  await expect(vieja).toHaveURL(/\/ingresar/);
});

test("en inglés no queda nada en español, y los ítems tienen su propio idioma", async ({ page, isMobile }) => {
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["GRUPOS", "BANCO", "ASISTENCIA", "MIEMBROS", "NOTAS", "CUENTAS"] }));
  await page.goto("/cuenta");
  await page.getByLabel("Página").selectOption("en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My account");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // Lo que escribió la gente queda como lo escribió.
  const escrito = new Set((await sql<{ texto: string }>("select motivo_baja as texto from gld_miembros union select mensaje_ingreso from gld_miembros union select comentario from gld_respuestas union select motivo from gld_banco_pedidos")).map(({ texto }) => texto));
  // Si quedara algo sin traducir, tendría alguna de estas palabras.
  const enEspanol = /(^|[^\p{L}])(el|la|los|las|un|una|de|del|que|y|en|con|para|por|no hay|todavía|tu|su|se|quién|cuando|más)([^\p{L}]|$)/iu;
  for (const ruta of ["/", "/raid", "/raid/grupos", "/raid/asistencia", "/banco", "/banco/pedidos", "/banco/movimientos", "/banco/resolver", "/banco/actualizar", "/miembros", "/miembros/altas", "/miembros/cuentas", "/historial", "/guias", "/cuenta"]) {
    await page.goto(ruta);
    const textos = await page.evaluate(() => {
      const propios = ".nombre, .item, .dicho, .persona b, .ficha b, .indice .pieza b, option, .desplegable > button, .barra-logo, .suave b, .mensaje";
      const camino = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const vistos: string[] = [];
      while (camino.nextNode()) {
        const padre = camino.currentNode.parentElement!;
        if (!padre.closest(`script, style, ${propios}`) && camino.currentNode.textContent!.trim()) {
          vistos.push(camino.currentNode.textContent!.trim());
        }
      }
      return vistos;
    });
    expect(textos.filter((texto) => enEspanol.test(texto) && !escrito.has(texto)), ruta).toEqual([]);
    expect(textos.filter((texto) => /\b(null|undefined|NaN|Invalid Date)\b/.test(texto)), ruta).toEqual([]);
  }
  await page.goto("/banco");
  await page.getByLabel("Item names").selectOption("es");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bank");
  if (!isMobile) {
    await page.getByRole("button", { name: "Language" }).click();
    await page.getByRole("menuitemradio", { name: "Page in Spanish" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Banco");
  }
});

test("nada se sale de la pantalla, de 320 a 1440 de ancho", async ({ page }) => {
  test.slow(); // son 54 páginas
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["GRUPOS", "BANCO", "ASISTENCIA", "MIEMBROS", "NOTAS", "CUENTAS"] }));
  for (const ancho of [320, 390, 600, 860, 1024, 1440]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    for (const ruta of ["/", "/raid", "/raid/grupos", "/raid/asistencia", "/banco", "/banco/actualizar", "/miembros", "/miembros/cuentas", "/cuenta"]) {
      await page.goto(ruta);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${ruta} a ${ancho}`).toBeLessThanOrEqual(0);
    }
  }
});
