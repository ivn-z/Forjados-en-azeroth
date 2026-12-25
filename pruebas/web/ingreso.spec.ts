import { APELLIDO, avisa, crearPersona, entrar, expect, INICIO, inventarClave, inventarNombre, leerGm, tarjeta, test, valor, ventana, sql } from "./util";

test("sin entrar no se ve nada, y después de entrar vuelve a donde iba", async ({ page }) => {
  const persona = await crearPersona();
  await page.goto("/banco/movimientos");
  await expect(page).toHaveURL("/ingresar?volver=%2Fbanco%2Fmovimientos");
  await entrar(page, persona, /\/banco\/movimientos$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Banco");

  // Ya adentro, el ingreso no se muestra. Un link de afuera no puede mandar a otro sitio.
  await page.goto("/ingresar?volver=https://example.com");
  await expect(page).toHaveURL(INICIO);
});

test("un usuario o una contraseña mal dan siempre el mismo mensaje, y después de cinco la cuenta espera", async ({ page }) => {
  const persona = await crearPersona();
  await page.goto("/ingresar");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".falla")).toHaveText(["Falta completar: Usuario.", "Falta completar: Contraseña."]);
  for (const usuario of ["NADIE.ASI", ...Array(5).fill(persona.usuario)]) {
    await page.getByLabel("Usuario", { exact: true }).fill(usuario);
    await page.getByLabel("Contraseña", { exact: true }).fill(inventarClave());
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator(".nota")).toHaveText("El usuario o la contraseña no coinciden.");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeEnabled();
  }
  // Ni con la contraseña correcta, hasta que pase el tiempo.
  await page.getByLabel("Contraseña", { exact: true }).fill(persona.clave);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".nota")).toBeVisible();
  expect(await valor("select bloqueado_hasta > now() from seg_usuarios where usuario = $1", [persona.usuario])).toBe(true);
});

test("recordarme deja la sesión un mes; sin eso, se va con el navegador", async ({ page, context }) => {
  const persona = await crearPersona();
  await entrar(page, persona);
  const sesion = async () => (await context.cookies()).filter(({ name }) => name.startsWith("sesion"));
  expect((await sesion()).length).toBeGreaterThan(0);
  for (const { expires, httpOnly, sameSite } of await sesion()) {
    expect({ expires, httpOnly, sameSite }).toEqual({ expires: -1, httpOnly: true, sameSite: "Lax" });
  }
  await page.goto("/cuenta");
  await page.locator(".titulo").getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/ingresar");
  expect(await sesion()).toEqual([]);
  expect(await valor("select count(*)::int from auth.sessions where user_id = (select auth_id from seg_usuarios where usuario = $1)", [persona.usuario])).toBe(0);

  await page.getByLabel("Recordarme en este dispositivo").check();
  await entrar(page, persona);
  const dias = ((await sesion())[0].expires - Date.now() / 1000) / 86400;
  expect(Math.round(dias)).toBe(30);
});

test("en la beta, quien se registra entra en el momento y como officer", async ({ page }) => {
  await sql("update seg_parametros set valor = '1' where codigo = 'BETA_ABIERTA'");
  const nombre = inventarNombre();
  const clave = inventarClave();
  await page.goto("/ingresar");
  await page.getByRole("link", { name: "Crear mi cuenta", exact: true }).click();
  await page.getByLabel("Nombre del personaje").fill(nombre);
  await expect(page.getByLabel("Apellido del personaje")).toHaveAccessibleDescription("Si lo dejás vacío, queda Forever.");
  await page.getByText("Chamán", { exact: true }).click();
  await page.getByText("Healer", { exact: true }).click();
  await page.getByLabel("Usuario para entrar").fill(nombre);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByLabel("Repetila").fill(`${clave}x`);
  await page.getByRole("button", { name: "Crear la cuenta y entrar" }).click();
  await expect(page.locator(".falla")).toHaveText("Las dos contraseñas no son iguales.");
  await page.getByLabel("Repetila").fill(clave);
  await page.getByRole("button", { name: "Crear la cuenta y entrar" }).click();
  await expect(page).toHaveURL(INICIO);
  await avisa(page, "Ya sos parte de la guild. Probá todo lo que quieras.");
  await page.goto("/miembros/cuentas");
  await expect(tarjeta(page, nombre)).toContainText("Officer por la beta");
  await page.goto("/cuenta");
  await expect(tarjeta(page, nombre).locator("h3")).toHaveText(`${nombre} Forever`);
});

test("sin beta, el ingreso espera a que un officer lo acepte", async ({ page, otra }) => {
  await sql("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  const nombre = inventarNombre();
  const clave = inventarClave();
  await page.goto("/pedir-ingreso");
  await page.getByLabel("Nombre del personaje").fill(nombre);
  await page.getByText("Druida", { exact: true }).click();
  await page.getByText("DPS", { exact: true }).click();
  await page.getByLabel("Usuario para entrar").fill(nombre);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByLabel("Repetila").fill(clave);
  await page.getByLabel("Mensaje para los officers").fill("Juego los martes.");
  await page.getByRole("button", { name: "Enviar el pedido" }).click();
  await expect(page.locator(".falla")).toHaveText("Falta completar: Apellido del personaje.");
  await page.getByLabel("Apellido del personaje").fill(APELLIDO);
  await page.getByRole("button", { name: "Enviar el pedido" }).click();
  await expect(page).toHaveURL(/\/ingresar$/);
  await avisa(page, /^Pedido enviado/);
  await page.getByLabel("Usuario", { exact: true }).fill(nombre);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".nota")).toBeVisible();

  const officer = await otra();
  await entrar(officer, leerGm());
  await officer.goto("/miembros/altas");
  await expect(tarjeta(officer, nombre)).toContainText("Juego los martes.");
  await tarjeta(officer, nombre).getByRole("button", { name: "Aceptar" }).click();
  await ventana(officer).getByLabel("Con qué rango entra").selectOption("Raider");
  await ventana(officer).getByRole("button", { name: "Aceptar" }).click();
  await avisa(officer, "Ya es parte de la guild y puede entrar con su usuario.");
  await expect(tarjeta(officer, nombre)).toContainText("Raider, desde el");

  await entrar(page, { usuario: nombre, clave });
});

test("al servicio de cuentas no se le puede hablar por afuera de la app", async ({ request }) => {
  const api = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
  const headers = { apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "" };
  const persona = await crearPersona();
  const direccion = `${persona.usuario.toLowerCase()}@forjados.invalid`;

  // Registrarse: cualquiera tiene la clave publicable.
  const alta = await request.post(`${api}/auth/v1/signup`, { headers, data: { email: "alguien@example.com", password: inventarClave() } });
  expect(alta.ok()).toBe(false);
  expect(await valor("select count(*)::int from auth.users where email = 'alguien@example.com'")).toBe(0);

  // Entrar sí se puede, y no da nada que la app no dé: ni escribir en las tablas ni cambiar la dirección.
  const entrada = await request.post(`${api}/auth/v1/token?grant_type=password`, { headers, data: { email: direccion, password: persona.clave } });
  const propias = { ...headers, authorization: `Bearer ${(await entrada.json()).access_token}` };
  expect((await request.put(`${api}/auth/v1/user`, { headers: propias, data: { email: "otra@example.com" } })).ok()).toBe(false);
  expect(await valor("select count(*)::int from auth.users where email = $1", [direccion])).toBe(1);
  expect((await request.patch(`${api}/rest/v1/gld_miembros?id=eq.${persona.miembro}`, { headers: propias, data: { rango: "GM" } })).status()).toBe(403);
  expect((await request.post(`${api}/rest/v1/rpc/rango_cambiar`, { headers: propias, data: { p_miembro: persona.miembro, p_rango: "OFFICER" } })).ok()).toBe(false);
  expect((await request.get(`${api}/rest/v1/seg_codigos`, { headers: propias })).ok()).toBe(false);
  expect(await valor("select rango from gld_miembros where id = $1", [persona.miembro])).toBe("RAIDER");
});
