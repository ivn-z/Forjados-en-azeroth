import { abrirRaid, anotar, avisa, crearPersona, entrar, expect, INICIO, leerGm, llenarBanco, sql, test, valor, ventana, type Persona } from "./util";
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

const hoja = (pagina: Page, titulo: string | RegExp): Locator => pagina.locator(".hoja", { has: pagina.getByRole("heading", { name: titulo, level: 3 }) });
const renglon = (pagina: Page, texto: string | RegExp): Locator => pagina.locator(".recientes").getByRole("link", { name: texto });
/** Lo que le falta a alguien nuevo: responder cada raid que está abierta. */
const abiertas = () => valor("select count(*)::int from gld_eventos where estado = 'ABIERTO' and inicio > now()");
const resumen = (cuantas: number) => (cuantas === 0 ? "No te queda nada pendiente." : cuantas === 1 ? "Te queda 1 cosa pendiente." : `Te quedan ${cuantas} cosas pendientes.`);

test("un raider ve lo que le falta a él, y responde la raid desde ahí", async ({ page }) => {
  const [raider, otro] = [await crearPersona({ clase: "MAGO" }), await crearPersona()];
  const raid = await abrirLaProxima();
  await anotar(raid, otro);
  const cuantas = await abiertas();
  await entrar(page, raider);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu tablón");
  await expect(page.locator(".letrero")).toContainText(resumen(cuantas));
  const cartel = page.locator(".cartel");
  await expect(cartel).toContainText("Van 1 de 10. Todavía no respondiste.");
  // Lo de los officers no aparece, ni la gente de la guild.
  await expect(page.getByRole("heading", { name: "Para la guild" })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(otro.nombre);
  await expect(page.locator("main")).toContainText("Todavía no hay nada.");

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
  await renglon(page, /Hiciste tus SR de Hyjal Summit/).click();
  await expect(page).toHaveURL(/\/softreserve$/);
});

test("lo último que hizo queda a mano, y las guías que vio, hasta que sale", async ({ page, isMobile }) => {
  const raider = await crearPersona();
  const item = await llenarBanco(9);
  await entrar(page, raider);
  await page.goto("/banco");
  await page.locator(".tarjeta", { hasText: item.nombre }).getByRole("button", { name: "Pedir" }).click();
  await ventana(page).getByLabel("Cuántos necesitás").fill("2");
  await ventana(page).getByRole("button", { name: "Pedir" }).click();
  await avisa(page, "Pedido hecho. Un officer del banco lo va a ver.");
  await page.goto("/guias");
  const guia = page.locator(".indice a").nth(1);
  const nombre = await guia.locator("b").innerText();
  await guia.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nombre);
  const vista = page.url();

  await page.goto("/");
  await expect(page.locator(".recientes li")).toHaveCount(2);
  await expect(page.locator(".mios")).toContainText("1 en espera");
  await renglon(page, `Viste la guía «${nombre}»`).click();
  await expect(page).toHaveURL(vista);
  await page.goBack();
  await expect(renglon(page, `Pediste 2 ${item.nombre}`)).toContainText("Esperando respuesta");
  await sql("update gld_banco_pedidos set estado = 'ENTREGADO', entregado = 1, resuelto_el = now() where gldmie_id = $1", [raider.miembro]);
  await page.reload();
  await expect(renglon(page, `Pediste 2 ${item.nombre}`)).toContainText("Te entregaron 1");
  await renglon(page, `Pediste 2 ${item.nombre}`).click();
  await expect(page).toHaveURL(/\/banco\/pedidos$/);

  // Las guías se anotan en el dispositivo: al salir se borran, por si lo usa otra persona.
  if (isMobile) {
    await page.goto("/cuenta");
    await page.getByRole("button", { name: "Salir" }).click();
  } else {
    await page.getByRole("button", { name: raider.nombre }).click();
    await page.getByRole("menuitem", { name: "Salir" }).click();
  }
  await expect(page).toHaveURL(/\/ingresar/);
  await entrar(page, raider);
  await expect(page.locator(".recientes li")).toHaveCount(1);
});

test("a quien tiene permisos se le suma lo que la guild espera de él", async ({ page, otra }) => {
  const [raider, officer] = [await crearPersona(), await crearPersona({ rango: "OFFICER", permisos: ["BANCO"] })];
  const item = await llenarBanco(5);
  await sql("update gld_banco_pedidos set estado = 'CANCELADO' where estado = 'PENDIENTE'");
  await sql("insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad) values ($1, $2, 4)", [raider.miembro, item.id]);
  const raid = await abrirLaProxima();
  await anotar(raid, raider);
  // Con la beta abierta, un officer puede todo.
  await sql("update seg_parametros set valor = '0' where codigo = 'BETA_ABIERTA'");
  await entrar(page, officer);
  await expect(page.getByRole("heading", { name: "Para la guild" })).toBeVisible();
  await expect(hoja(page, "1 pedido al banco")).toContainText(`${raider.nombre} pide 4 ${item.nombre}`);
  await expect(hoja(page, /^Grupos de/)).toHaveCount(0);
  await hoja(page, "1 pedido al banco").getByRole("link", { name: "Resolver" }).click();
  await expect(page).toHaveURL(/\/banco\/resolver$/);

  // El GM ve todo, y en la vista previa, el tablón del otro.
  const suya = await otra();
  await entrar(suya, leerGm());
  await expect(hoja(suya, "Grupos de Barrow Deeps").first()).toContainText("Queda 1 persona sin ubicar.");
  await verComo(suya, raider);
  await expect(suya.locator(".cartel")).toContainText(`Vas con ${raider.nombre}.`);
  await expect(suya.getByRole("heading", { name: "Para la guild" })).toHaveCount(0);
  await suya.getByRole("button", { name: "Volver a mi vista" }).click();
  await expect(suya).toHaveURL(INICIO);
  await expect(suya.getByRole("heading", { name: "Para la guild" })).toBeVisible();
});

async function verComo(pagina: Page, { nombre }: Persona) {
  await pagina.goto("/miembros/cuentas");
  await pagina.locator(".tarjeta", { hasText: nombre }).getByRole("button", { name: "Ver como" }).click();
  await expect(pagina.locator(".previa")).toContainText(nombre);
}
