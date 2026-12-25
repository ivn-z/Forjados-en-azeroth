-- Pruebas del addon, sin el juego:  lua5.1 addon/pruebas/pruebas.lua
-- Con "muestra" al final, vuelve a escribir la captura de ejemplo que usan las pruebas de la web.
local aca = arg[0]:match("^(.*)/[^/]+$") or "."
package.path = aca .. "/?.lua;" .. package.path
local Cliente = require("cliente")
local CARPETA, MUESTRA = aca .. "/../ForjadosSync", aca .. "/ForjadosSync.lua"

local NOMBRES = {
  [13444] = { "Poción de maná sublime", 1 }, [12360] = { "Barra de arcanita", 2 }, [13468] = { "Loto negro", 2 },
  [18562] = { "Mineral de elementio", 5 }, [20725] = { "Cristal de nexo |A:Tier2:17:15|a", 4 },
}

local function Datos(cambios)
  local datos = {
    guild = "Forjados en Azeroth", reino = "", personaje = "Dromek", version = "1.0.0", hora = 1798146000, nombres = NOMBRES,
    banco = {
      { nombre = "Pociones", casillas = { [1] = { 13444, 20 }, [2] = { 13444, 5 }, [98] = { 13468, 3 } } },
      { nombre = "Materiales", casillas = { [7] = { 12360, 40 }, [8] = { 20725, 2 } } },
      { nombre = "", casillas = {} },
      { nombre = 'La "caja" \\ fuerte', casillas = { [1] = { 18562, 1 } }, cerrada = true },
    },
  }
  for clave, valor in pairs(cambios or {}) do
    datos[clave] = valor
  end
  return datos
end

local function Iniciar(cambios)
  local cliente = Cliente.Nuevo(Datos(cambios))
  return cliente, cliente:Cargar(CARPETA)
end

local function Guild(cliente)
  local _, guild = next(cliente.global.ForjadosSyncDB.guilds)
  return guild
end

local function Igual(uno, otro, que)
  if uno ~= otro then
    error(string.format("%s: se esperaba <%s> y vino <%s>", que or "no coincide", tostring(otro), tostring(uno)), 2)
  end
end

local function Dijo(cliente, parte)
  for _, texto in ipairs(cliente.dicho) do
    if texto:find(parte, 1, true) then
      return
    end
  end
  error("No dijo <" .. parte .. ">. Dijo: " .. table.concat(cliente.dicho, " / "), 2)
end

--- "1:13444x20 2:13444x5 ..."
local function Contenido(guild, numero)
  local partes = {}
  for lugar, una in ipairs(guild.pestanias[numero].casillas or {}) do
    partes[lugar] = una[1] .. ":" .. una[2] .. "x" .. una[3]
  end
  return table.concat(partes, " ")
end

local pruebas = {
  { "lee todas las pestañas que se pueden ver, de a una y empezando por la que está a la vista", function()
    local cliente = Iniciar({ aLaVista = 2 })
    cliente:Abrir()
    cliente:Pasar(30)
    local guild = Guild(cliente)
    Igual(Contenido(guild, 1), "1:13444x20 2:13444x5 98:13468x3")
    Igual(Contenido(guild, 2), "7:12360x40 8:20725x2")
    Igual(Contenido(guild, 3), "")
    Igual(guild.pestanias[3].hora ~= nil, true, "la vacía cuenta como leída")
    Igual(guild.pestanias[4].hora, nil, "la que no se puede ver no cuenta")
    Igual(table.concat(cliente.pedidos, " "), "2 1 3 3", "la vacía se pregunta dos veces")
    Igual(guild.items[20725][1], "Cristal de nexo", "sin el dibujo que el juego le agrega")
    Dijo(cliente, "leí 3 de 4 pestañas")
    Dijo(cliente, 'no tenés permiso para ver: La "caja" \\ fuerte')
  end },
  { "deja el texto para copiar, y lo abre el botón o el comando", function()
    local cliente = Iniciar()
    cliente:Abrir()
    cliente:Pasar(30)
    cliente.global.SlashCmdList.FORJADOSSYNC("")
    local caja
    for _, marco in ipairs(cliente.marcos) do
      caja = marco.marcado and marco or caja
    end
    Igual(caja.escrito, Guild(cliente).texto)
    Igual(caja.escrito:sub(1, 26), 'ForjadosSync:{"esquema":1,')
    caja.escrito = "algo"
    caja.guiones.OnTextChanged(caja, true)
    Igual(caja.escrito, Guild(cliente).texto, "si se escribe encima, vuelve a como estaba")
  end },
  { "si se cierra antes de terminar, guarda lo que leyó y dice qué falta", function()
    local cliente = Iniciar({ demora = 1 })
    cliente:Abrir()
    cliente:Pasar(1.5)
    cliente:Cerrar()
    cliente:Pasar(30)
    local guild = Guild(cliente)
    Igual(guild.pestanias[1].hora ~= nil, true)
    Igual(guild.pestanias[2].hora, nil)
    Igual(guild.texto:find('"n":2,"nombre":"Materiales"}', 1, true) ~= nil, true, "en el texto va sin leer")
    Dijo(cliente, "Faltó leer: Materiales, pestaña 3")
    Igual(#cliente.pedidos, 2, "cerrado no pide más")
  end },
  { "cada pestaña guarda su última lectura con su hora", function()
    local cliente = Iniciar()
    cliente:Abrir()
    cliente:Pasar(30)
    cliente:Cerrar()
    local guardado, primera = cliente.global.ForjadosSyncDB, Guild(cliente).pestanias[2].hora
    local otro = Iniciar({ guardado = guardado, hora = 1798150000, personaje = "Otro", sinResponder = { [2] = true, [3] = true } })
    otro:Abrir()
    otro:Pasar(60)
    local guild = Guild(otro)
    Igual(guild.pestanias[2].hora, primera, "la que no respondió queda como estaba")
    Igual(guild.pestanias[2].personaje, "Dromek")
    Igual(guild.pestanias[1].personaje, "Otro")
    Igual(guild.pestanias[1].hora > primera, true)
    Dijo(otro, "no pude leer: Materiales, pestaña 3")
  end },
  { "espera a que terminen de cargar los ítems", function()
    local cliente = Iniciar({ tarda = { [13468] = 1 } })
    cliente:Abrir()
    cliente:Pasar(30)
    Igual(Contenido(Guild(cliente), 1), "1:13444x20 2:13444x5 98:13468x3")
  end },
  { "si un ítem no carga nunca, la pestaña queda sin leer en lugar de quedar mal", function()
    local cliente = Iniciar({ tarda = { [13468] = 1000 } })
    cliente:Abrir()
    cliente:Pasar(60)
    Igual(Guild(cliente).pestanias[1].hora, nil)
    Dijo(cliente, "leí 2 de 4 pestañas")
    Dijo(cliente, "no pude leer: Pociones")
  end },
  { "un ítem sin ícono no pasa por una casilla vacía", function()
    local cliente = Iniciar({ sinIcono = { [13468] = true } })
    cliente:Abrir()
    cliente:Pasar(30)
    Igual(Contenido(Guild(cliente), 1), "1:13444x20 2:13444x5 98:13468x3")
    Igual(Guild(cliente).items[13468][3], 0)
  end },
  { "si el juego guarda solo la última pestaña que se pidió, no se pierde lo que se leyó de las otras", function()
    local cliente = Iniciar({ soloLaUltima = true })
    cliente:Abrir()
    cliente:Pasar(30)
    cliente:Avisar("GUILDBANKBAGSLOTS_CHANGED")
    cliente:Pasar(5)
    Igual(Contenido(Guild(cliente), 1), "1:13444x20 2:13444x5 98:13468x3")
    Igual(Contenido(Guild(cliente), 2), "7:12360x40 8:20725x2")
    Dijo(cliente, "leí 3 de 4 pestañas")
  end },
  { "un aviso por otra pestaña no hace pasar por vacía a la que se espera", function()
    local cliente = Iniciar({ demora = 2 })
    cliente:Abrir()
    cliente:Pasar(0.2)
    cliente:Avisar("GUILDBANKBAGSLOTS_CHANGED")
    cliente:Pasar(30)
    Igual(Contenido(Guild(cliente), 1), "1:13444x20 2:13444x5 98:13468x3")
    Igual(Contenido(Guild(cliente), 2), "7:12360x40 8:20725x2")
  end },
  { "si alguien saca algo con el banco abierto, se vuelve a leer", function()
    local cliente = Iniciar()
    cliente:Abrir()
    cliente:Pasar(30)
    cliente.banco[1].casillas[1] = nil
    cliente:Avisar("GUILDBANKBAGSLOTS_CHANGED")
    cliente:Pasar(1)
    Igual(Contenido(Guild(cliente), 1), "2:13444x5 98:13468x3")
    Igual(Guild(cliente).texto:find("[1,13444,20]", 1, true), nil)
    cliente:Cerrar()
    cliente:Avisar("GUILDBANKBAGSLOTS_CHANGED")
    cliente:Pasar(5)
    Igual(Contenido(Guild(cliente), 1), "2:13444x5 98:13468x3", "cerrado no se lee nada")
  end },
  { "espera a que el juego diga cuántas pestañas hay", function()
    local cliente = Iniciar({ tardaEnContar = 1.2 })
    cliente:Abrir()
    cliente:Pasar(30)
    Dijo(cliente, "leí 3 de 4 pestañas")
    local vacio = Iniciar({ banco = {} })
    vacio:Abrir()
    vacio:Pasar(30)
    Dijo(vacio, "todavía no tiene pestañas")
  end },
  { "otras ventanas del juego y quien no tiene guild no hacen nada", function()
    local cliente, suyo = Iniciar()
    cliente:Avisar("PLAYER_INTERACTION_MANAGER_FRAME_SHOW", 8)
    cliente:Pasar(30)
    Igual(#cliente.pedidos, 0)
    suyo.Mostrar()
    Dijo(cliente, "todavía no leí el banco")
    cliente.guild = nil
    cliente:Abrir()
    cliente:Pasar(30)
    suyo.Mostrar()
    Igual(#cliente.pedidos, 0)
    Dijo(cliente, "no está en ninguna guild")
  end },
  { "un banco lleno sale entero y con los renglones cortados", function()
    local lleno = {}
    for numero = 1, 8 do
      lleno[numero] = { nombre = "P" .. numero, casillas = {} }
      for casilla = 1, 98 do
        lleno[numero].casillas[casilla] = { 10000 + numero * 100 + casilla, 1000 }
      end
    end
    local cliente = Iniciar({ banco = lleno })
    cliente:Abrir()
    cliente:Pasar(60)
    local texto, casillas, largo = Guild(cliente).texto, 0, 0
    for _ in texto:gmatch("%[%d+,%d+,%d+%]") do
      casillas = casillas + 1
    end
    for renglon in texto:gmatch("[^\n]+") do
      largo = math.max(largo, #renglon)
    end
    Igual(casillas, 784)
    Igual(largo < 400, true, "el renglón más largo tiene " .. largo)
  end },
  { "la muestra que usan las pruebas de la web es la que escribe el addon", function()
    local cliente = Iniciar()
    cliente:Abrir()
    cliente:Pasar(30)
    cliente:Cerrar()
    if arg[1] == "muestra" then
      local archivo = assert(io.open(MUESTRA, "w"))
      archivo:write(cliente:Guardado())
      archivo:close()
    end
    local archivo = assert(io.open(MUESTRA))
    Igual(archivo:read("*a"), cliente:Guardado(), "volvé a escribirla con: lua5.1 addon/pruebas/pruebas.lua muestra")
    archivo:close()
  end },
}

local fallas = 0
for _, prueba in ipairs(pruebas) do
  local bien, falla = xpcall(prueba[2], debug.traceback)
  print((bien and "bien   " or "FALLÓ  ") .. prueba[1])
  if not bien then
    fallas = fallas + 1
    print(falla)
  end
end
print(string.format("%d pruebas, %d fallas", #pruebas, fallas))
os.exit(fallas == 0 and 0 or 1)
