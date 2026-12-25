import { APELLIDO, avisa, crearPersona, entrar, expect, INICIO, inventarClave, inventarNombre, leerGm, panel, sql, tarjeta, test, valor, ventana } from "./util";

test("la invitación lleva todos los personajes, y quien entra elige su main", async ({ page, otra }) => {
  await sql("update seg_parametros set valor = '1' where codigo = 'BETA_ABIERTA'");
  const nombre = inventarNombre();
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["MIEMBROS"] }));
  await page.goto("/miembros/altas");
  await page.getByRole("button", { name: "Invitar a alguien" }).click();
  await ventana(page).getByRole("button", { name: "Crear la invitación" }).click();
  await expect(ventana(page).locator(".falla")).toHaveCount(3);
  await ventana(page).getByLabel("Nombre del personaje").fill(nombre.toLowerCase());
  await ventana(page).getByLabel("Apellido del personaje").fill(APELLIDO.toLowerCase());
  await ventana(page).getByText("Mago").click();
  await ventana(page).getByText("DPS").click();
  await ventana(page).getByRole("button", { name: "Agregar otro personaje" }).click();
  await expect(ventana(page).locator(".sumado")).toHaveText(new RegExp(`${nombre} ${APELLIDO}Mago, DPS`));
  // En la beta el apellido se puede dejar vacío.
  await ventana(page).getByLabel("Nombre del personaje").fill(`${nombre}dos`);
  await ventana(page).getByText("Paladín").click();
  await ventana(page).getByText("Healer").click();
  await ventana(page).getByRole("button", { name: "Crear la invitación" }).click();
  await expect(ventana(page).locator(".mensaje")).toContainText(`${nombre}, con este link entrás a la app`);
  const link = /http\S+/.exec(await ventana(page).locator(".mensaje").innerText())![0];
  await ventana(page).getByRole("button", { name: "Listo" }).click();
  await expect(tarjeta(panel(page, "Activos"), nombre)).toContainText("Todavía no entró a la app.");

  // El link lleva el código después del #, y se borra de la dirección al abrirlo.
  const nueva = await otra();
  await nueva.goto(link);
  await expect(nueva.getByRole("heading", { level: 1 })).toHaveText(`Hola, ${nombre}`);
  expect(nueva.url()).not.toContain("#");
  await expect(nueva.getByLabel("Tu usuario")).toHaveValue(nombre.toUpperCase());
  await nueva.getByText(`${nombre}dos`).click();
  await expect(nueva.getByLabel("Tu usuario")).toHaveValue(`${nombre}dos`.toUpperCase());
  const clave = inventarClave();
  await nueva.getByLabel("Contraseña", { exact: true }).fill(clave);
  await nueva.getByLabel("Repetila").fill(clave);
  await nueva.getByRole("button", { name: "Entrar" }).click();
  await expect(nueva).toHaveURL(INICIO);
  await nueva.goto("/cuenta");
  await expect(nueva.locator(".tarjeta", { has: nueva.locator(".es-principal") }).locator("h3")).toHaveText(`${nombre}dos Forever`);

  // El código sirve una sola vez.
  const tarde = await otra();
  await tarde.goto(link);
  await expect(tarde.locator(".nota")).toBeVisible();
});

test("un código también se puede escribir a mano, y sirve para elegir otra contraseña", async ({ page, otra }) => {
  const persona = await crearPersona();
  await entrar(page, leerGm());
  await page.goto("/miembros/cuentas");
  await tarjeta(page, persona.nombre).getByRole("button", { name: "Abrir" }).click();
  await ventana(page).getByRole("button", { name: "Generar un código" }).click();
  const codigo = await ventana(page).locator(".codigo").innerText();
  expect(codigo).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);

  const suya = await otra();
  await suya.goto("/ingresar");
  await suya.getByRole("link", { name: "Tengo un código" }).click();
  await suya.getByLabel("Código").fill("AAAA-AAAA-AAAA");
  await suya.getByRole("button", { name: "Seguir" }).click();
  await expect(suya.locator(".nota")).toBeVisible();
  await suya.getByLabel("Código").fill(` ${codigo.toLowerCase()} `);
  await suya.getByRole("button", { name: "Seguir" }).click();
  await expect(suya.locator(".ingreso-caja")).toContainText(`Elegí otra contraseña. Tu usuario es ${persona.usuario}.`);
  const clave = inventarClave();
  await suya.getByLabel("Contraseña", { exact: true }).fill(clave);
  await suya.getByLabel("Repetila").fill(clave);
  await suya.getByRole("button", { name: "Entrar" }).click();
  await expect(suya).toHaveURL(INICIO);
});

test("las notas las ven solo los officers con permiso", async ({ page, otra }) => {
  const persona = await crearPersona({ clase: "BRUJO" });
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["NOTAS"] }));
  await page.goto("/miembros");
  await page.getByLabel("Buscar").fill(persona.nombre.toLowerCase());
  await expect(page.locator(".tarjetas .tarjeta")).toHaveCount(1);
  await tarjeta(page, persona.nombre).getByRole("button", { name: "Notas" }).click();
  await expect(ventana(page)).toContainText("Todavía no hay notas.");
  await ventana(page).getByLabel("Nota nueva").fill("Muy puntual.");
  await ventana(page).getByRole("button", { name: "Guardar la nota" }).click();
  await avisa(page, "Nota guardada.");
  await tarjeta(page, persona.nombre).getByRole("button", { name: "Notas" }).click();
  await expect(ventana(page).locator(".dicho")).toHaveText("Muy puntual.");

  const suya = await otra();
  await entrar(suya, persona);
  await suya.goto("/miembros");
  await expect(suya.getByRole("button", { name: "Notas" })).toHaveCount(0);
});

test("una baja corta el acceso en el momento, y se puede volver", async ({ page, otra }) => {
  const persona = await crearPersona();
  const suya = await otra();
  await entrar(suya, persona);
  await entrar(page, leerGm());
  await page.goto("/miembros/altas");
  await tarjeta(panel(page, "Activos"), persona.nombre).getByRole("button", { name: "Dar de baja" }).click();
  await ventana(page).getByLabel("Motivo").fill("Dejó de jugar");
  await ventana(page).getByRole("button", { name: "Dar de baja" }).click();
  await avisa(page, /^Baja registrada/);
  await expect(tarjeta(panel(page, "Bajas"), persona.nombre)).toContainText("Dejó de jugar");
  await suya.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Banco" }).click();
  await expect(suya).toHaveURL(/\/ingresar/);
  await tarjeta(panel(page, "Bajas"), persona.nombre).getByRole("button", { name: "Reincorporar" }).click();
  await avisa(page, "De vuelta en la guild.");
  await expect(tarjeta(panel(page, "Activos"), persona.nombre)).toBeVisible();
});

test("bloquear, cambiar el rango, dar permisos y mirar como otro", async ({ page, otra }) => {
  await sql("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  const persona = await crearPersona();
  const suya = await otra();
  await entrar(suya, persona);
  await entrar(page, leerGm());
  await page.goto("/miembros/cuentas");
  const suCuenta = tarjeta(page, persona.nombre);
  await suCuenta.getByRole("button", { name: "Abrir" }).click();
  await ventana(page).getByRole("button", { name: "Bloquear la cuenta" }).click();
  await ventana(page).getByRole("button", { name: "Bloquear la cuenta" }).click();
  await avisa(page, "Cuenta bloqueada.");
  await suya.reload();
  await expect(suya).toHaveURL(/\/ingresar/);
  await ventana(page).getByRole("button", { name: "Desbloquear la cuenta" }).click();
  await avisa(page, "Cuenta desbloqueada.");

  await ventana(page).getByLabel("Rango").selectOption("Officer");
  await ventana(page).getByRole("button", { name: "Cambiar el rango" }).click();
  await avisa(page, "Rango cambiado.");
  const llave = ventana(page).getByRole("switch", { name: "Banco" });
  const estaba = await llave.getAttribute("aria-checked");
  await llave.click();
  await expect(llave).toHaveAttribute("aria-checked", estaba === "true" ? "false" : "true");
  await expect.poll(() => valor<string>("select situacion from seg_permisos_usuarios where segusu_id = (select id from seg_usuarios where usuario = $1) and segper_id = (select id from seg_permisos where codigo = 'BANCO')", [persona.usuario]))
    .toBe(estaba === "true" ? "INACTIVO" : "ACTIVO");
  await ventana(page).getByRole("button", { name: "Cerrar" }).click();

  // El GM ve la app como esa persona, sin poder cambiar nada.
  await suCuenta.getByRole("button", { name: "Ver como" }).click();
  await expect(page.locator(".previa")).toContainText(`Vista previa: así ve la app ${persona.nombre}. No se puede modificar nada.`);
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Agregar un personaje" }).click();
  await ventana(page).getByLabel("Nombre").fill(inventarNombre());
  await ventana(page).getByLabel("Apellido").fill(APELLIDO);
  await ventana(page).getByText("Mago").click();
  await ventana(page).getByText("DPS").click();
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await avisa(page, /vista previa/i);
  await ventana(page).getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Volver a mi vista" }).click();
  await expect(page.locator(".previa")).toHaveCount(0);
});

test("la beta se termina y se vuelve a abrir desde la app", async ({ page }) => {
  await sql("select app.segpar_cambiar_beta(true)").catch(() => sql("update seg_parametros set valor = '1' where codigo = 'BETA_ABIERTA'"));
  await entrar(page, leerGm());
  await page.goto("/miembros/cuentas");
  await page.getByRole("button", { name: "Terminar la beta" }).click();
  await ventana(page).getByRole("button", { name: "Terminar la beta" }).click();
  await avisa(page, "La beta terminó. Cada uno volvió al rango que tenía.");
  await expect(panel(page, "Beta abierta")).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir la beta" }).click();
  await ventana(page).getByRole("button", { name: "Abrir la beta" }).click();
  await avisa(page, "La beta está abierta.");
  await expect(panel(page, "Beta abierta")).toBeVisible();
});
