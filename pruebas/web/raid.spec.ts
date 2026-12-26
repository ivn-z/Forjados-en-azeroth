import { abrirRaid, anotar, APELLIDO, avisa, crearPersona, entrar, expect, leerGm, leerLista, panel, sql, tarjeta, test, valor, ventana, volver } from "./util";

test("la hora del servidor está a la vista, y sigue corriendo", async ({ page, isMobile }) => {
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["GRUPOS", "ASISTENCIA"] }));
  await abrirRaid();
  // El reloj del juego marcaba 17:46 en ese momento. El navegador de las pruebas está en Buenos Aires.
  await page.clock.setFixedTime(new Date("2026-12-25T23:46:40Z"));
  for (const seccion of ["/raid", "/raid/grupos", "/raid/asistencia"]) {
    await page.goto(seccion);
    await expect(page.locator(".reloj time")).toHaveText("17:46");
    await expect(page.locator(".reloj")).toContainText("Todos los horarios están en hora del servidor.");
    await expect(page.locator(".bajada")).toContainText(/ a las \d\d:\d\d hora del servidor/);
    if (!isMobile) {
      // En la computadora va a la altura del nombre, y los botones a la de las raids.
      const medio = async (donde: string) => {
        const { y, height } = (await page.locator(donde).first().boundingBox())!;
        return y + height / 2;
      };
      expect(Math.abs(await medio(".reloj") - await medio("h1"))).toBeLessThan(6);
      expect(Math.abs(await medio(".raids-y-botones .boton") - await medio(".raids .pieza-icono"))).toBeLessThan(1);
    }
  }
  await page.goto("/raid");
  await page.getByRole("button", { name: "Nueva raid" }).click();
  await expect(ventana(page).getByLabel("Día y hora")).toHaveAccessibleDescription("Es hora del servidor: ahora marca 17:46.");
  await page.goto("/");
  await expect(page.locator(".letrero")).toContainText(", 17:46 en el servidor.");
  await page.clock.setFixedTime(new Date("2026-12-26T05:00:05Z"));
  await expect(page.locator(".letrero")).toContainText(", 23:00 en el servidor.");
});

test("un officer abre una raid y cada uno responde con quien quiere", async ({ page, otra }) => {
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["GRUPOS"] }));
  await page.goto("/raid");
  await page.getByRole("button", { name: "Nueva raid" }).click();
  await ventana(page).getByRole("button", { name: "Abrir la anotación" }).click();
  await expect(ventana(page).locator(".falla")).toHaveText("Falta completar: Raid.");
  await ventana(page).getByLabel("Raid").selectOption({ label: "Hyjal Summit (20 lugares)" });
  await ventana(page).getByLabel("Día y hora").fill("2027-03-06T18:30");
  await ventana(page).getByRole("button", { name: "Abrir la anotación" }).click();
  await avisa(page, "Raid abierta: la guild ya se puede anotar.");
  await expect(page).toHaveURL(/\/raid\?ver=\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hyjal Summit");
  // La hora es la del servidor del juego, esté donde esté quien la carga.
  await expect(page.locator(".bajada")).toContainText("Sábado 6/3 a las 18:30 hora del servidor");
  const raid = new URL(page.url()).searchParams.get("ver");
  expect(await valor("select inicio = '2027-03-07T00:30:00Z' from gld_eventos where id = $1", [raid])).toBe(true);

  const raider = await crearPersona({ clase: "SACERDOTE", rol: "HEALER" });
  await sql("insert into gld_personajes (gldmie_id, gldcla_id, nombre, rol, es_principal) select $1, id, $2, 'TANQUE', 'N' from gld_clases where codigo = 'DRUIDA'", [raider.miembro, `${raider.nombre}b`]);
  const suya = await otra();
  await entrar(suya, raider);
  await suya.goto(`/raid?ver=${raid}`);
  await expect(panel(suya, "Tu lugar").locator(".respuesta-dada h2")).toHaveText("Todavía no respondiste");
  await expect(suya.getByRole("link", { name: "Armar grupos" })).toHaveCount(0);
  await suya.getByRole("button", { name: "Responder" }).click();
  await ventana(suya).getByText("Llego tarde").click();
  await ventana(suya).getByText(`${raider.nombre}b`).click();
  await ventana(suya).getByLabel("Comentario para los officers").fill("Salgo a las nueve");
  await ventana(suya).getByRole("button", { name: "Confirmar" }).click();
  await avisa(suya, "Listo, tu respuesta quedó guardada.");
  await expect(panel(suya, "Tu lugar").locator(".respuesta-dada h2")).toHaveText(`Llegás tarde con ${raider.nombre}b`);
  await expect(panel(suya, "Tu lugar").locator(".respuesta-dada")).toContainText("Druida, tanque. Los grupos todavía no se publicaron.");
  await expect(suya.locator(".respuesta .dicho")).toHaveText("Salgo a las nueve");
  await expect(panel(suya, "Quiénes van").locator("section", { hasText: "Tanques" }).locator(".ficha", { hasText: `${raider.nombre}b` })).toContainText("Llega tarde");

  // Cerrar la ventana sin confirmar no cambia nada.
  await suya.getByRole("button", { name: "Cambiar mi respuesta" }).click();
  await ventana(suya).getByText("No voy").click();
  await ventana(suya).getByRole("button", { name: "Cancelar" }).click();
  await expect(panel(suya, "Tu lugar").locator(".respuesta-dada h2")).toHaveText(`Llegás tarde con ${raider.nombre}b`);
});

test("los grupos se arman arrastrando, y la guild ve solo lo publicado", async ({ page, otra, isMobile }) => {
  const raid = await abrirRaid();
  const gente = [await crearPersona({ clase: "GUERRERO", rol: "TANQUE" }), await crearPersona({ clase: "PALADIN", rol: "HEALER" }), await crearPersona()];
  const [tanque, healer, dps] = await Promise.all(gente.map((uno) => anotar(raid, uno)));
  const persona = (id: number) => page.locator(`[data-persona="${id}"]:not(.fantasma)`);
  const lugar = (cual: string) => page.locator(`[data-lugar="${cual}"]`);
  const guardado = (id: number) => valor<string>("select coalesce(max(grupo || '-' || posicion), 'sin') from gld_grupos where gldeve_id = $1 and gldper_id = $2 and version = 'BORRADOR' and situacion = 'ACTIVO'", [raid, id]);
  await entrar(page, leerGm());
  await page.goto(`/raid/grupos?ver=${raid}`);

  if (isMobile) {
    // En el teléfono: tocar a la persona y después el lugar.
    await persona(tanque).tap();
    await lugar("1-1").tap();
  } else {
    await persona(tanque).hover();
    await page.mouse.down();
    const caja = (await lugar("1-1").boundingBox())!;
    await page.mouse.move(caja.x + 60, caja.y + 20, { steps: 8 });
    await expect(page.locator(".fantasma")).toBeVisible();
    await expect(lugar("1-1")).toHaveClass(/es-destino/);
    await page.mouse.up();
  }
  await expect(lugar("1-1")).toContainText(gente[0].nombre);
  await expect.poll(() => guardado(tanque)).toBe("1-1");

  // Sobre uno ocupado, los dos cambian de lugar.
  await persona(healer).click();
  await lugar("2-3").click();
  await expect.poll(() => guardado(healer)).toBe("2-3");
  await persona(healer).click();
  await persona(tanque).click();
  await expect(lugar("1-1")).toContainText(gente[1].nombre);
  await expect(lugar("2-3")).toContainText(gente[0].nombre);
  await expect.poll(() => guardado(tanque)).toBe("2-3");
  await expect.poll(() => guardado(healer)).toBe("1-1");

  // Mientras no se publica, la guild no ve nada.
  const suya = await otra();
  await entrar(suya, gente[0]);
  await suya.goto(`/raid?ver=${raid}`);
  await expect(panel(suya, "Los grupos")).toHaveCount(0);
  await page.getByRole("button", { name: "Publicar" }).click();
  await avisa(page, /^Publicado: la guild ya ve estos grupos/);
  await suya.reload();
  await expect(panel(suya, "Tu lugar").locator(".respuesta-dada")).toContainText("Estás en el grupo 2.");
  await expect(panel(suya, "Los grupos").locator(".es-yo")).toHaveText(gente[0].nombre);

  // Un cambio después de publicar queda anotado, y se puede volver atrás.
  await persona(dps).click();
  await lugar("1-2").click();
  await expect(tarjeta(page, gente[2].nombre)).toContainText("entra al grupo 1");
  await suya.reload();
  await expect(panel(suya, "Los grupos")).not.toContainText(gente[2].nombre);
  await page.getByRole("button", { name: "Volver a lo publicado" }).click();
  await ventana(page).getByRole("button", { name: "Volver a lo publicado" }).click();
  await avisa(page, "Los grupos volvieron a como los ve la guild.");
  await expect(lugar("0-0")).toContainText(gente[2].nombre);

  await page.getByRole("button", { name: "Vaciar", exact: true }).click();
  await ventana(page).getByRole("button", { name: "Vaciar" }).click();
  await avisa(page, "Grupos vacíos.");
  await expect(lugar("1-1")).toHaveText("Libre");
  await page.getByRole("button", { name: "Deshacer el vaciado" }).click();
  await avisa(page, "Los grupos volvieron a como estaban.");
  await expect(lugar("1-1")).toContainText(gente[1].nombre);

  // Al enviarlos, a cada uno le llega su aviso: a los dos con lugar, y al que quedó en banca.
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(ventana(page).getByLabel("Mensaje para el canal")).toHaveValue(new RegExp(gente[1].nombre));
  await ventana(page).getByRole("button", { name: "Enviar" }).click();
  await avisa(page, "Listo. Avisos nuevos: 3.");
  await expect(page.locator(".bajada")).toContainText("Los grupos ya se enviaron");
  await suya.reload();
  await tarjeta(suya, "Estás en el grupo 2.").getByRole("button", { name: "Entendido" }).click();
  await expect(panel(suya, "Avisos")).toHaveCount(0);
});

test("se puede sumar a alguien de afuera, anotar a quien no respondió y cancelar la raid", async ({ page }) => {
  const raid = await abrirRaid("Onyxia's Lair");
  const callado = await crearPersona();
  const anotado = await crearPersona();
  await anotar(raid, anotado);
  await entrar(page, leerGm());
  // Para Onyxia no se definió cuántos van de cada rol: se ve solo cuántos hay.
  await page.goto(`/raid?ver=${raid}`);
  await expect(panel(page, "Quiénes van").locator(".rotulo span")).toHaveText(["0", "0", "1"]);
  await page.goto(`/raid/grupos?ver=${raid}`);
  await page.getByRole("button", { name: "Sumar a alguien de afuera" }).click();
  await ventana(page).getByLabel("Nombre del personaje").fill(`${callado.nombre}ext`);
  await ventana(page).getByLabel("Apellido del personaje").fill(APELLIDO);
  await ventana(page).getByText("Brujo").click();
  await ventana(page).getByText("DPS").click();
  await ventana(page).getByRole("button", { name: "Sumar", exact: true }).click();
  await avisa(page, "Sumado: ya está para ubicar en un grupo.");
  await expect(page.locator('[data-lugar="0-0"]')).toContainText(`${callado.nombre}ext`);
  await tarjeta(page, callado.nombre).getByRole("button", { name: "Anotar" }).click();
  await avisa(page, "Anotado. Ya está en la lista para ubicar.");
  await expect(page.locator('[data-lugar="0-0"]').getByText(callado.nombre, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cancelar esta raid" }).click();
  await ventana(page).getByRole("button", { name: "Volver" }).click();
  expect(await valor("select estado from gld_eventos where id = $1", [raid])).toBe("ABIERTO");
  await page.getByRole("button", { name: "Cancelar esta raid" }).click();
  await ventana(page).getByRole("button", { name: "Cancelar esta raid" }).click();
  await avisa(page, "Raid cancelada.");
  expect(await valor("select estado from gld_eventos where id = $1", [raid])).toBe("CANCELADO");
  expect(await valor("select count(*)::int from gld_avisos where gldeve_id = $1 and tipo = 'CANCELADA'", [raid])).toBeGreaterThan(0);
});

test("el SoftReserve está en cada raid: un officer pone el link y cada uno dice cuándo hizo los suyos", async ({ page, otra }) => {
  const raider = await crearPersona();
  const raid = await abrirRaid("Hyjal Summit");
  await anotar(raid, raider);
  await entrar(page, raider);
  await page.goto(`/raid?ver=${raid}`);
  const reservas = panel(page, "SoftReserve");
  await expect(reservas).toContainText("Todavía no hay lista");
  await expect(reservas.getByRole("button")).toHaveCount(0);

  const suya = await otra();
  await suya.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await entrar(suya, leerGm());
  // La página que había antes lleva a las raids.
  await suya.goto("/softreserve");
  await expect(suya).toHaveURL(/\/raid$/);
  await suya.goto(`/raid?ver=${raid}`);
  const lista = panel(suya, "SoftReserve");
  await lista.getByRole("button", { name: "Poner el link" }).click();
  await ventana(suya).getByLabel("Link de la raid en softres.it").fill("https://example.com/raid/abc");
  await ventana(suya).getByRole("button", { name: "Guardar" }).click();
  await avisa(suya, /^Tiene que ser el link de una raid de softres\.it/);
  await ventana(suya).getByLabel("Link de la raid en softres.it").fill("https://softres.it/raid/Prueba1");
  await ventana(suya).getByRole("button", { name: "Guardar" }).click();
  await avisa(suya, "Link guardado: la guild ya puede reservar.");
  await expect(lista).toContainText("La lista está abierta");
  await lista.getByRole("button", { name: "Copiar link" }).click();
  await avisa(suya, "Link copiado.");
  expect(await suya.evaluate(() => navigator.clipboard.readText())).toBe("https://softres.it/raid/Prueba1");

  await page.reload();
  await expect(reservas).toContainText("Te faltan tus SR");
  await expect(reservas.getByRole("link", { name: "Hacer mis SR" })).toHaveAttribute("href", "https://softres.it/raid/Prueba1");
  await reservas.getByRole("button", { name: "Ya los hice" }).click();
  await avisa(page, "Listo, tus SR quedan como hechos.");
  await expect(reservas).toContainText("Ya hiciste tus SR");
  await expect(reservas.getByRole("link", { name: "Abrir la lista" })).toHaveAttribute("href", "https://softres.it/raid/Prueba1");
  await expect(reservas.getByRole("button", { name: "Ya los hice" })).toHaveCount(0);

  await lista.getByRole("button", { name: "Cambiar el link" }).click();
  await ventana(suya).getByLabel("Link de la raid en softres.it").fill("");
  await ventana(suya).getByRole("button", { name: "Guardar" }).click();
  await avisa(suya, "Link quitado.");
  await expect(lista).toContainText("Todavía no hay lista");
});

test("lo que cada uno reservó en softres.it se ve solo, sin que avise nada", async ({ page, otra }) => {
  const [raider, callado] = [await crearPersona(), await crearPersona({ clase: "PICARO" })];
  const raid = await abrirRaid("Hyjal Summit");
  await anotar(raid, raider);
  await anotar(raid, callado);
  await sql("update gld_eventos_cores set softres_url = 'https://softres.it/raid/Prueba3' where gldeve_id = $1", [raid]);
  const espada = `Espada ${raider.nombre}`;
  const numero = 910000 + raider.miembro;
  await sql("select app.gldite_obtener_id($1, $2, 'EQUIPO', 'EPICO', 'inv_sword_39', $3)", [espada, numero, `Sword ${raider.nombre}`]);
  await entrar(page, raider);
  await page.goto(`/raid?ver=${raid}`);
  const reservas = panel(page, "SoftReserve");
  const van = panel(page, "Quiénes van");
  await expect(reservas).toContainText("Te faltan tus SR");
  await expect(van).not.toContainText("Ya reservaron");

  // Va a reservar, y al volver ya se ve.
  const nueva = page.context().waitForEvent("page");
  await reservas.getByRole("link", { name: "Hacer mis SR" }).click();
  await (await nueva).close();
  await leerLista(raid, [[`${raider.nombre} ${APELLIDO}`, [numero, 7654321, numero]], ["Desconocido Total", [numero]]]);
  const pedido = page.waitForRequest("**/revisar-reservas");
  await volver(page);
  expect((await pedido).postDataJSON()).toEqual({ evento: raid, ya: true });
  await avisa(page, "Vimos tus SR en la lista.");
  await expect(reservas).toContainText("Ya hiciste tus SR");
  await expect(reservas.locator(".mis-sr li")).toHaveText([`2${espada}`, "Ítem 7654321"]);
  await expect(reservas.getByRole("link", { name: espada })).toHaveAttribute("href", `https://www.wowhead.com/forever/mx/item=${numero}`);
  await expect(reservas.getByRole("button", { name: "Ya los hice" })).toHaveCount(0);
  await expect(van).toContainText("Ya reservaron 1 de 2.");
  await expect(van.locator(".ficha", { hasText: raider.nombre }).getByRole("link", { name: espada })).toBeVisible();
  // A quién le falta y quién está de más lo ve quien arma la raid.
  await expect(van).not.toContainText("Sin SR");
  await expect(van).not.toContainText("Desconocido Total");
  const suya = await otra();
  await entrar(suya, leerGm());
  await suya.goto(`/raid?ver=${raid}`);
  const visto = panel(suya, "Quiénes van");
  await expect(visto).toContainText("Están en la lista sin anotarse a la raid: Desconocido Total.");
  await expect(visto.locator(".ficha", { hasText: callado.nombre })).toContainText("Sin SR");
  await expect(visto.locator(".ficha", { hasText: raider.nombre })).not.toContainText("Sin SR");

  // Si avisa y no está en la lista, se le dice. Y si el link está mal, no hay nada para reservar.
  await leerLista(raid, []);
  await volver(page);
  await expect(reservas).toContainText("Te faltan tus SR");
  await reservas.getByRole("button", { name: "Ya los hice" }).click();
  await expect(reservas).toContainText(`En la lista no está ${raider.nombre}. Fijate con qué nombre reservaste.`);
  await leerLista(raid, [], "NO_EXISTE");
  await volver(suya);
  await expect(panel(suya, "SoftReserve")).toContainText("softres.it no la encuentra. Revisá el link.");
  await expect(panel(suya, "SoftReserve").getByRole("link", { name: "Hacer mis SR" })).toHaveCount(0);
});

test("si la guild va en varios cores, cada uno tiene su lista, y desde el inicio se llega a todas", async ({ page }) => {
  const raider = await crearPersona();
  const raid = await abrirRaid("Barrow Deeps", 1);
  await anotar(raid, raider);
  await sql("update gld_eventos set cores = 2 where id = $1", [raid]);
  await sql("insert into gld_eventos_cores (gldeve_id, core) values ($1, 2)", [raid]);
  await sql("update gld_eventos_cores set softres_url = 'https://softres.it/raid/Core' || core where gldeve_id = $1", [raid]);
  await entrar(page, raider);
  await page.locator(".hoja", { hasText: "Tus SR de Barrow Deeps" }).getByRole("link", { name: "Hacer mis SR" }).click();
  await expect(page).toHaveURL(new RegExp(`/raid\\?ver=${raid}#softreserve$`));
  const reservas = panel(page, "SoftReserve");
  await expect(reservas).toBeInViewport();
  for (const [core, nombre] of ["Barrow Deeps, core A", "Barrow Deeps, core B"].entries()) {
    await expect(tarjeta(reservas, nombre).getByRole("link", { name: "Hacer mis SR" })).toHaveAttribute("href", `https://softres.it/raid/Core${core + 1}`);
  }
  // Se avisa una sola vez, por todos.
  await reservas.getByRole("button", { name: "Ya los hice" }).click();
  await avisa(page, "Listo, tus SR quedan como hechos.");
  await expect(reservas).toContainText("Ya hiciste tus SR");
  await expect(reservas.getByRole("link", { name: "Abrir la lista" })).toHaveCount(2);
  await sql("update gld_eventos set estado = 'CANCELADO' where id = $1", [raid]);
});

test("la asistencia, el loot y el resultado quedan en el historial al cerrar la raid", async ({ page }) => {
  const raid = await abrirRaid("Barrow Deeps", 1);
  const [uno, otro, tercero] = [await crearPersona({ clase: "PICARO" }), await crearPersona({ clase: "CAZADOR" }), await crearPersona()];
  for (const persona of [uno, otro, tercero]) {
    await anotar(raid, persona);
  }
  const nombreDeItem = `Daga ${uno.nombre}`;
  await sql("select app.gldite_obtener_id($1, $2, 'EQUIPO', 'EPICO', 'inv_sword_39', $3)", [nombreDeItem, 900000 + uno.miembro, `Dagger ${uno.nombre}`]);
  await entrar(page, await crearPersona({ rango: "OFFICER", permisos: ["ASISTENCIA"] }));
  await page.goto(`/raid/asistencia?ver=${raid}`);
  const estado = (persona: string, cual: string) => tarjeta(panel(page, "Asistencia"), persona).getByRole("button", { name: cual });
  await estado(uno.nombre, "Tarde").click();
  await expect(estado(uno.nombre, "Tarde")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => valor("select max(estado) from gld_asistencias where gldeve_id = $1", [raid])).toBe("TARDE");

  await page.getByRole("button", { name: "Pegar los nombres" }).click();
  await ventana(page).getByLabel("Quiénes estuvieron").fill(`${uno.nombre.toUpperCase()}\n${otro.nombre}, Desconocidisimo`);
  await ventana(page).getByRole("button", { name: "Cargar" }).click();
  await avisa(page, "Presentes: 2. No reconocí a: Desconocidisimo.");
  await expect(estado(otro.nombre, "Vino")).toHaveAttribute("aria-pressed", "true");

  // El loot: se busca el ítem y se elige quién lo ganó.
  await page.getByRole("button", { name: "Cargar loot" }).click();
  await ventana(page).getByLabel("Ítem").fill(`dagger ${uno.nombre}`);
  await ventana(page).getByRole("option", { name: nombreDeItem }).click();
  await ventana(page).getByRole("button", { name: "Cargar" }).click();
  await expect(ventana(page).locator(".falla")).toHaveText("Falta completar: Quién lo ganó.");
  await ventana(page).getByLabel("Quién lo ganó").selectOption(uno.nombre);
  await ventana(page).getByLabel("Jefe").fill("Chillhowl");
  await ventana(page).getByRole("button", { name: "Cargar" }).click();
  await avisa(page, "Loot cargado.");
  await expect(tarjeta(panel(page, "Loot"), nombreDeItem)).toContainText(uno.nombre);

  await tarjeta(panel(page, "Jefes y log"), "Resultado").getByRole("button", { name: "Cargar" }).click();
  await ventana(page).getByLabel("Jefes muertos").fill("99");
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await avisa(page, /^Esa raid tiene \d+ jefes/);
  await ventana(page).getByLabel("Jefes muertos").fill("3");
  await ventana(page).getByLabel("Link del log").fill("https://www.warcraftlogs.com/reports/prueba123");
  await ventana(page).getByRole("button", { name: "Guardar" }).click();
  await avisa(page, "Resultado guardado.");

  await page.getByRole("button", { name: "Cerrar la raid" }).click();
  await ventana(page).getByRole("button", { name: "Cerrar la raid" }).click();
  await avisa(page, "Raid cerrada. Ya está en el historial de cada uno.");

  await page.goto("/historial");
  await page.getByLabel("De quién").selectOption(uno.nombre);
  await expect(page).toHaveURL(new RegExp(`de=${uno.miembro}$`));
  await expect(page.locator(".bajada")).toHaveText("1 de 1 raid: 100% de asistencia");
  await expect(tarjeta(panel(page, "Loot ganado"), nombreDeItem)).toContainText("Barrow Deeps, Chillhowl");
  await expect(tarjeta(panel(page, "Raids"), "Barrow Deeps")).toContainText(`Fue con ${uno.nombre}`);
  await expect(panel(page, "Raids").getByRole("link", { name: "Ver el log" })).toHaveAttribute("href", "https://www.warcraftlogs.com/reports/prueba123");
});
