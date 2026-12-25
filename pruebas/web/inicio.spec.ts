import { abrirRaid, anotar, avisa, crearPersona, entrar, expect, INICIO, leerGm, leerLista, llenarBanco, sql, tarjeta, test, valor, ventana, volver, type Persona } from "./util";
import type { Locator, Page } from "@playwright/test";

/* La raid de cada prueba empieza enseguida, así es la del cartel aunque haya otras abiertas. Al terminar se cancela. */
const mias: number[] = [];
async function abrirLaProxima(nombre?: string): Promise<number> {
  const raid = await abrirRaid(nombre);
  await sql("update gld_eventos set inicio = now() + interval '40 minutes' where id = $1", [raid]);
  mias.push(raid);
  return raid;
}
test.afterEach(async () => {
  await sql("update gld_eventos set estado = 'CANCELADO' where id = any ($1)", [mias.splice(0)]);
});

const hoja = (pagina: Page, titulo: string | RegExp): Locator => pagina.locator(".hoja", { has: pagina.getByRole("heading", { name: titulo, level: 2 }) });
/** Las hojas que solo ve quien tiene el permiso para hacerlo. */
const DE_OFFICERS = /por resolver$|^Grupos de|^Asistencia de|entrar$/;
/** Lo que le falta a alguien nuevo: responder cada raid que está abierta. */
const abiertas = () => valor("select count(*)::int from gld_eventos where estado = 'ABIERTO' and inicio > now()");
const resumen = (cuantas: number) => (cuantas === 0 ? "No te queda nada pendiente." : cuantas === 1 ? "Te queda 1 cosa pendiente." : `Te quedan ${cuantas} cosas pendientes.`);

test("un raider ve lo que le falta a él, y responde la raid desde ahí", async ({ page }) => {
  const [raider, otro] = [await crearPersona({ clase: "MAGO" }), await crearPersona()];
  const raid = await abrirLaProxima();
  await anotar(raid, otro);
  const cuantas = await abiertas();
  await entrar(page, raider);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tablón de Novedades");
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));
  const cartel = page.locator(".cartel");
  await expect(cartel).toContainText("Van 1 de 10. Todavía no respondiste.");
  // Lo de los officers no aparece, ni la gente de la guild.
  await expect(hoja(page, DE_OFFICERS)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(otro.nombre);

  // Tocar una respuesta no guarda nada: hay que confirmar.
  await cartel.getByRole("button", { name: "Voy", exact: true }).click();
  await expect(ventana(page).getByRole("radio", { name: "Voy", exact: true })).toBeChecked();
  await ventana(page).getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await valor("select count(*)::int from gld_respuestas where gldeve_id = $1", [raid])).toBe(1);

  await cartel.getByRole("button", { name: "Llego tarde" }).click();
  await ventana(page).getByRole("button", { name: "Confirmar" }).click();
  await avisa(page, "Listo, tu respuesta quedó guardada.");
  await expect(cartel).toContainText(`Llegás tarde con ${raider.nombre}. Los grupos todavía no se publicaron.`);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas - 1));
  await cartel.getByRole("link", { name: "Ver la raid" }).click();
  await expect(page).toHaveURL(new RegExp(`/raid\\?ver=${raid}$`));
});

test("a quien no puso apellido le queda Forever, y al terminar la beta el tablón se lo pide", async ({ page }) => {
  await sql("update seg_parametros set valor = '1' where codigo = 'BETA_ABIERTA'");
  const raider = await crearPersona();
  const alt = `${raider.nombre}alt`;
  await sql("update gld_personajes set apellido = null where gldmie_id = $1", [raider.miembro]);
  await sql("insert into gld_personajes (gldmie_id, gldcla_id, nombre, rol, es_principal) values ($1, app.gldcla_obtener_id('DRUIDA'), $2, 'HEALER', 'N')", [raider.miembro, alt]);
  const cuantas = await abiertas();
  await entrar(page, raider);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));
  await page.goto("/cuenta");
  await expect(page.locator(".tarjeta h3")).toHaveText([`${raider.nombre} Forever`, `${alt} Forever`]);
  // Lo que puso la app no se ofrece como si lo hubiera escrito: si lo guarda así, sigue siendo provisorio.
  await tarjeta(page, alt).getByRole("button", { name: "Editar" }).click();
  await expect(ventana(page).getByLabel("Apellido")).toHaveValue("");
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await avisa(page, "Personaje guardado.");

  await sql("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  await page.goto("/");
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas + 1));
  const faltan = hoja(page, "Faltan 2 apellidos");
  await expect(faltan).toContainText("Hasta que lo pongas, queda Forever.");
  await faltan.getByRole("button", { name: "Completar" }).click();
  await ventana(page).getByLabel(`Apellido de ${raider.nombre}`, { exact: true }).fill("de la montaña");
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await expect(ventana(page).locator(".falla")).toHaveText(`Falta completar: Apellido de ${alt}.`);
  await ventana(page).getByLabel(`Apellido de ${alt}`).fill("Rama");
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await avisa(page, "Apellidos guardados.");
  await expect(faltan).toHaveCount(0);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));
  await page.goto("/cuenta");
  await expect(page.locator(".tarjeta h3")).toHaveText([`${raider.nombre} De La Montaña`, `${alt} Rama`]);
});

test("los SR y los avisos se recuerdan hasta que cada uno dice que ya está", async ({ page }) => {
  const raider = await crearPersona();
  const raid = await abrirLaProxima("Hyjal Summit");
  await anotar(raid, raider);
  await sql("update gld_eventos_cores set softres_url = 'https://softres.it/raid/Prueba2' where gldeve_id = $1", [raid]);
  await sql("insert into gld_avisos (gldmie_id, gldeve_id, tipo, grupo) values ($1, $2, 'LUGAR', 2)", [raider.miembro, raid]);
  const cuantas = await abiertas();
  await entrar(page, raider);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas + 1));

  const aviso = hoja(page, /^Estás en el grupo 2\.$/);
  await expect(aviso).toContainText("Hyjal Summit");
  await aviso.getByRole("button", { name: "Entendido" }).click();
  await expect(aviso).toHaveCount(0);

  const reservas = hoja(page, "Tus SR de Hyjal Summit");
  await expect(reservas.getByRole("link", { name: "Hacer mis SR" })).toHaveAttribute("href", "https://softres.it/raid/Prueba2");
  await reservas.getByRole("button", { name: "Ya los hice" }).click();
  await avisa(page, "Listo, tus SR quedan como hechos.");
  await expect(reservas).toHaveCount(0);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas - 1));
});

test("cuando sus SR aparecen en la lista de softres.it, no hay nada que recordarle", async ({ page }) => {
  const raider = await crearPersona();
  const raid = await abrirLaProxima("Hyjal Summit");
  await anotar(raid, raider);
  await sql("update gld_eventos_cores set softres_url = 'https://softres.it/raid/Prueba4' where gldeve_id = $1", [raid]);
  await leerLista(raid, []);
  const cuantas = await abiertas();
  await entrar(page, raider);
  const reservas = hoja(page, "Tus SR de Hyjal Summit");
  await expect(reservas).toBeVisible();
  await leerLista(raid, [[raider.nombre, [19019]]]);
  await volver(page);
  await avisa(page, "Vimos tus SR en la lista.");
  await expect(reservas).toHaveCount(0);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas - 1));
});

test("sus solicitudes al banco: lo que espera y las respuestas que no vio", async ({ page }) => {
  const [raider, officer] = [await crearPersona(), await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] })];
  const item = await llenarBanco(9);
  await sql("insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad) values ($1, $2, 7)", [officer.miembro, item.id]);
  const cuantas = await abiertas();
  await entrar(page, raider);
  const solicitudes = hoja(page, "Solicitudes al Banco");
  const pedido = (texto: string) => solicitudes.getByRole("listitem").filter({ hasText: texto });
  await expect(solicitudes).toContainText("No tenés nada esperando.");
  await solicitudes.getByRole("link", { name: "Pedir algo al banco" }).click();
  await expect(page).toHaveURL(/\/banco$/);

  for (const cantidad of ["2", "3", "1"]) {
    await page.locator(".tarjeta", { hasText: item.nombre }).getByRole("button", { name: "Pedir" }).click();
    await ventana(page).getByLabel("Cuántos necesitás").fill(cantidad);
    await ventana(page).getByRole("button", { name: "Pedir" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page.goto("/");
  await expect(solicitudes.getByRole("listitem")).toHaveCount(3);
  await expect(pedido("Esperando respuesta")).toHaveCount(3);
  await expect(solicitudes.getByRole("button")).toHaveCount(0);
  // Esperar una respuesta no es algo que le falte hacer a él.
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));

  const responder = (cantidad: number, estado: string, entregado: number | null, motivo: string | null) =>
    sql("update gld_banco_pedidos set estado = $3, entregado = $4, motivo = $5, resuelto_el = now(), segusu_id = (select id from seg_usuarios where gldmie_id = $6) where gldmie_id = $1 and cantidad = $2",
      [raider.miembro, cantidad, estado, entregado, motivo, officer.miembro]);
  await responder(3, "ENTREGADO", 2, null);
  await responder(1, "RECHAZADO", null, "Queda para el tanque");
  await page.reload();
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas + 2));
  await expect(pedido("Rechazado")).toContainText(`${item.nombre}Rechazado por ${officer.nombre}Queda para el tanque`);
  await expect(pedido("Entregado")).toContainText(`${officer.nombre} te dio 2`);
  await expect(solicitudes.getByRole("listitem").last()).toContainText("Esperando respuesta");

  // Cada respuesta se queda hasta que él dice que la vio.
  await pedido("Entregado").getByRole("button", { name: "Entendido" }).click();
  await expect(pedido("Entregado")).toHaveCount(0);
  await expect(pedido("Rechazado")).toHaveCount(1);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas + 1));

  // O hasta que entra a Mis pedidos, donde están todos.
  await solicitudes.getByRole("link", { name: "Ver todos mis pedidos" }).click();
  await expect(page).toHaveURL(/\/banco\/pedidos$/);
  await expect(page.locator(".lista .tarjeta")).toHaveCount(3);
  await expect.poll(() => valor("select count(*)::int from gld_banco_pedidos where gldmie_id = $1 and visto_el is not null", [raider.miembro])).toBe(2);
  await page.getByRole("link", { name: "Forjados en Azeroth" }).click();
  await expect(pedido("Esperando respuesta")).toHaveCount(1);
  await expect(solicitudes.getByRole("listitem")).toHaveCount(1);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));
});

test("en el mismo tablón, a quien puede hacer algo por la guild le aparece esa hoja", async ({ page, otra }) => {
  const [raider, officer] = [await crearPersona(), await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] })];
  const item = await llenarBanco(5);
  await sql("update gld_banco_pedidos set estado = 'CANCELADO' where estado = 'PENDIENTE'");
  await sql("insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad) values ($1, $2, 4)", [raider.miembro, item.id]);
  const raid = await abrirLaProxima();
  await anotar(raid, raider);
  // Con la beta abierta, un officer puede todo.
  await sql("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  const cuantas = await abiertas();
  await entrar(page, officer);
  const pedidos = hoja(page, "1 pedido por resolver");
  await expect(pedidos).toContainText(`${item.nombre}Para ${raider.nombre}`);
  await expect(hoja(page, DE_OFFICERS)).toHaveCount(1);
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas + 1));
  await pedidos.getByRole("link", { name: "Resolver" }).click();
  await expect(page).toHaveURL(/\/banco\/resolver$/);
  await page.getByRole("button", { name: "Entregar" }).click();
  await avisa(page, "Entregado. Quedó en el registro del banco.");
  await page.getByRole("link", { name: "Forjados en Azeroth" }).click();
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));
  await expect(hoja(page, DE_OFFICERS)).toHaveCount(0);

  // El GM ve todo, y en la vista previa, el tablón del otro.
  const suya = await otra();
  await entrar(suya, leerGm());
  await expect(hoja(suya, "Grupos de Barrow Deeps").first()).toContainText("Queda 1 persona sin ubicar.");
  await verComo(suya, raider);
  await expect(suya.locator(".cartel")).toContainText(`Vas con ${raider.nombre}.`);
  await expect(hoja(suya, DE_OFFICERS)).toHaveCount(0);
  await expect(hoja(suya, "Solicitudes al Banco")).toContainText(`${officer.nombre} te dio 4`);
  await suya.getByRole("button", { name: "Volver a mi vista" }).click();
  await expect(suya).toHaveURL(INICIO);
  await expect(hoja(suya, /^Grupos de/).first()).toBeVisible();
});

async function verComo(pagina: Page, { nombre }: Persona) {
  await pagina.goto("/miembros/cuentas");
  await pagina.locator(".tarjeta", { hasText: nombre }).getByRole("button", { name: "Ver como" }).click();
  await expect(pagina.locator(".previa")).toContainText(nombre);
}
