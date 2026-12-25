import { APELLIDO, expect, guardarGm, INICIO, inventarClave, inventarNombre, test, valor, sql } from "./util";

/* Crea al primer GM desde su página o, si la base ya tenía uno, le pone una contraseña de prueba. */
test("el primer GM se crea con el código de instalación", async ({ page }) => {
  const [previo] = await sql<{ miembro: string; usuario: string; nombre: string; cuenta: string }>(
    "select gldmie.id as miembro, gldmie.nombre, segusu.usuario, segusu.id as cuenta from gld_miembros gldmie join seg_usuarios segusu on segusu.gldmie_id = gldmie.id where gldmie.rango = 'GM'");
  const clave = inventarClave();
  // Las pruebas registran más gente que la que se suma en un día de verdad.
  await sql("update seg_parametros set valor = '100000' where codigo = 'INGRESOS_MAXIMO'");
  // A softres.it no se le pregunta nada: lo que contesta lo pone cada prueba.
  await sql("update seg_parametros set valor = 0 where codigo = 'SOFTRES_SEGUNDOS'");
  if (previo) {
    await sql("select app.segcre_guardar($1, $2)", [previo.cuenta, clave]);
    guardarGm({ usuario: previo.usuario, nombre: previo.nombre, miembro: Number(previo.miembro), clave });
    return;
  }

  const nombre = inventarNombre();
  await page.goto("/ingresar");
  await page.getByRole("link", { name: "Crear mi cuenta de GM" }).click();
  await page.getByRole("button", { name: "Crear la cuenta y entrar" }).click();
  // Todos menos el apellido: la base nueva arranca en beta.
  await expect(page.locator(".falla")).toHaveCount(7);

  await page.getByLabel("Nombre del personaje").fill(nombre.toLowerCase());
  await page.getByLabel("Apellido del personaje").fill(APELLIDO.toLowerCase());
  await page.getByText("Guerrero", { exact: true }).click();
  await page.getByText("Tanque", { exact: true }).click();
  await page.getByLabel("Usuario para entrar").fill(nombre);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByLabel("Repetila").fill(clave);
  await page.getByLabel("Código de instalación").fill("AAAA-AAAA-AAAA");
  await page.getByRole("button", { name: "Crear la cuenta y entrar" }).click();
  await expect(page.locator(".nota")).toHaveText("El código no es válido o ya venció.");

  await page.getByLabel("Código de instalación").fill((await valor<string>("select app.instalacion_codigo()")).toLowerCase());
  await page.getByRole("button", { name: "Crear la cuenta y entrar" }).click();
  await expect(page).toHaveURL(INICIO);
  guardarGm({ usuario: nombre.toUpperCase(), nombre, clave, miembro: Number(await valor("select id from gld_miembros where rango = 'GM'")) });

  // Con un GM, esa página ya no existe para nadie.
  await page.goto("/primer-gm");
  await expect(page).toHaveURL(INICIO);
});

