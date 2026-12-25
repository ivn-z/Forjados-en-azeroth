-- ForjadosSync: lee el banco de la guild cuando lo abrís.
-- Solo pide y mira pestañas: no mueve ítems, no toca el oro y no manda nada a ningún lado.
local _, suyo = ...

local CASILLAS = 98 -- las que tiene cada pestaña
local ASENTAR = 0.3 -- segundos desde el último aviso del juego: suelen llegar varios juntos
local ESPERA = 3 -- segundos que se espera la respuesta a un pedido
local INTENTOS = 4 -- veces que se pide una pestaña antes de darla por no leída

-- Mientras el banco está abierto: de qué guild es, qué falta pedir y qué se está esperando.
local lectura

function suyo.Decir(texto)
  print("|cffe0a458ForjadosSync:|r " .. texto)
end

--- Lo guardado de la guild del personaje, o nada si no está en una.
function suyo.Guild()
  local hermandad = GetGuildInfo("player")
  if not hermandad then
    return nil
  end
  if type(ForjadosSyncDB) ~= "table" or ForjadosSyncDB.esquema ~= suyo.ESQUEMA then
    ForjadosSyncDB = { esquema = suyo.ESQUEMA, guilds = {} }
  end
  ForjadosSyncDB.version = suyo.VERSION
  local reino = GetRealmName() or ""
  local clave = hermandad .. "-" .. reino
  local guild = ForjadosSyncDB.guilds[clave] or { hermandad = hermandad, reino = reino, total = 0, pestanias = {}, items = {} }
  ForjadosSyncDB.guilds[clave] = guild
  return guild
end

function suyo.Leyendo()
  return lectura ~= nil and not lectura.termino
end

--- "Pociones", o "pestaña 3" si no tiene nombre.
function suyo.NombreDePestania(guild, numero)
  local nombre = guild.pestanias[numero].nombre
  return nombre ~= "" and nombre or "pestaña " .. numero
end

local function Nombres(numeros)
  local nombres = {}
  for lugar, numero in ipairs(numeros) do
    nombres[lugar] = suyo.NombreDePestania(lectura.guild, numero)
  end
  return table.concat(nombres, ", ")
end

local function Programar(segundos, hacer)
  if lectura.reloj then
    lectura.reloj:Cancel()
  end
  lectura.reloj = C_Timer.NewTimer(segundos, hacer)
end

--- Lo que hay en una pestaña. El último valor es false si algo todavía no terminó de cargar.
local function Mirar(numero)
  local casillas, items, entera = {}, {}, true
  for casilla = 1, CASILLAS do
    local icono, cantidad, _, _, calidad = GetGuildBankItemInfo(numero, casilla)
    cantidad = cantidad or 0
    if icono or cantidad > 0 then
      local vinculo = GetGuildBankItemLink(numero, casilla)
      local id = vinculo and tonumber(vinculo:match("item:(%d+)"))
      if id and cantidad > 0 then
        local nombre = (vinculo:match("%[(.-)%]") or ""):gsub("|[AT].-|[at]", "")
        casillas[#casillas + 1] = { casilla, id, cantidad }
        items[id] = { strtrim(nombre), calidad or 1, tonumber(icono) or 0 }
      else
        entera = false
      end
    end
  end
  return casillas, items, entera
end

local function Guardar(numero, casillas, items)
  local pestania = lectura.guild.pestanias[numero]
  pestania.hora = GetServerTime()
  pestania.personaje = UnitName("player")
  pestania.casillas = casillas
  for id, datos in pairs(items) do
    lectura.guild.items[id] = datos
  end
  lectura.leidas[numero] = true
end

--- Vuelve a mirar las que ya respondieron, por si alguien sacó o dejó algo mientras tanto.
--- Si una que tenía cosas ahora parece vacía no se toca: puede ser que el juego ya no la tenga a mano.
local function Repasar()
  for numero in pairs(lectura.leidas) do
    local casillas, items, entera = Mirar(numero)
    if entera and #casillas > 0 then
      Guardar(numero, casillas, items)
    end
  end
end

--- Deja escrita la captura. Va en cada paso: si el juego se cierra de golpe, queda la última.
local function Escribir()
  local guild = lectura.guild
  guild.hora = GetServerTime()
  guild.personaje = UnitName("player")
  guild.texto = suyo.Texto(guild)
end

local function Terminar()
  Repasar()
  Escribir()
  lectura.termino = true
  local leidas = 0
  for _ in pairs(lectura.leidas) do
    leidas = leidas + 1
  end
  suyo.Decir(string.format("leí %d de %d pestañas. Tocá «Copiar para la web» o escribí /forjados.", leidas, lectura.guild.total))
  if #lectura.sinPermiso > 0 then
    suyo.Decir("no tenés permiso para ver: " .. Nombres(lectura.sinPermiso) .. ".")
  end
  if #lectura.sinRespuesta > 0 then
    suyo.Decir("no pude leer: " .. Nombres(lectura.sinRespuesta) .. ". Cerrá el banco y abrilo de nuevo.")
  end
end

local PedirLaSiguiente, Revisar

local function Pedir()
  lectura.intentos = lectura.intentos + 1
  QueryGuildBankTab(lectura.pedida)
  Programar(ESPERA, function() Revisar(false) end)
end

--- Mira la pestaña que se pidió. avisado: el juego dijo que cambió algo, que puede ser esa u otra.
function Revisar(avisado)
  local casillas, items, entera = Mirar(lectura.pedida)
  local vacia = entera and #casillas == 0
  if vacia and avisado then
    lectura.vacia = lectura.vacia + 1
  end
  -- Una vacía se pregunta dos veces: el primer aviso pudo ser por otra pestaña.
  if entera and (not vacia or lectura.vacia >= 2) then
    Guardar(lectura.pedida, casillas, items)
    Escribir()
    PedirLaSiguiente()
  elseif lectura.intentos < INTENTOS then
    Pedir()
  else
    table.insert(lectura.sinRespuesta, lectura.pedida)
    PedirLaSiguiente()
  end
end

function PedirLaSiguiente()
  lectura.pedida = table.remove(lectura.faltan, 1)
  lectura.intentos, lectura.vacia = 0, 0
  if lectura.pedida then
    Pedir()
  else
    Terminar()
  end
end

--- Anota qué pestañas hay y empieza por la que está a la vista. Al abrir, el juego puede tardar en decir cuántas son.
local function Preparar(vuelta)
  local guild, total = lectura.guild, GetNumGuildBankTabs()
  if total == 0 then
    if vuelta < 10 then
      Programar(0.5, function() Preparar(vuelta + 1) end)
    else
      lectura.termino = true
      suyo.Decir("este banco todavía no tiene pestañas.")
    end
    return
  end
  guild.total = total
  for numero = 1, total do
    local nombre, _, visible = GetGuildBankTabInfo(numero)
    guild.pestanias[numero] = guild.pestanias[numero] or {}
    guild.pestanias[numero].nombre = nombre or ""
    if not visible then
      table.insert(lectura.sinPermiso, numero)
    elseif numero == GetCurrentGuildBankTab() then
      table.insert(lectura.faltan, 1, numero)
    else
      table.insert(lectura.faltan, numero)
    end
  end
  PedirLaSiguiente()
end

local eventos = CreateFrame("Frame")
eventos:RegisterEvent("PLAYER_INTERACTION_MANAGER_FRAME_SHOW")
eventos:RegisterEvent("PLAYER_INTERACTION_MANAGER_FRAME_HIDE")
eventos:RegisterEvent("GUILDBANKBAGSLOTS_CHANGED")
eventos:SetScript("OnEvent", function(_, evento, tipo)
  if evento == "GUILDBANKBAGSLOTS_CHANGED" then
    if lectura and lectura.pedida then
      Programar(ASENTAR, function() Revisar(true) end)
    elseif lectura and lectura.termino then
      Programar(ASENTAR, function()
        Repasar()
        Escribir()
      end)
    end
  elseif tipo ~= Enum.PlayerInteractionType.GuildBanker then
    return
  elseif evento == "PLAYER_INTERACTION_MANAGER_FRAME_SHOW" then
    local guild = suyo.Guild()
    if guild and not lectura then
      lectura = { guild = guild, faltan = {}, leidas = {}, sinPermiso = {}, sinRespuesta = {} }
      -- En el cuadro siguiente la ventana del banco ya existe.
      C_Timer.After(0, suyo.PonerBoton)
      Preparar(1)
    end
  elseif lectura then
    if lectura.reloj then
      lectura.reloj:Cancel()
    end
    if lectura.pedida then
      table.insert(lectura.faltan, 1, lectura.pedida)
      suyo.Decir("cerraste el banco antes de que termine. Faltó leer: " .. Nombres(lectura.faltan) .. ".")
    end
    lectura = nil
  end
end)
