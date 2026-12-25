-- Un cliente de mentira, con lo que el addon usa del juego y nada más. Lo que no está acá
-- falla al usarse: si el addon toca una función nueva, la prueba lo dice.
-- Se porta como el de verdad en lo que importa: las pestañas llegan un rato después de
-- pedirlas, el aviso no dice cuál cambió y el vínculo de un ítem puede tardar más que su ícono.
local Cliente = {}
Cliente.__index = Cliente

local PROHIBIDAS = {
  "PickupGuildBankItem", "AutoStoreGuildBankItem", "SplitGuildBankItem", "PickupGuildBankMoney", "DepositGuildBankMoney",
  "WithdrawGuildBankMoney", "SetGuildBankTabInfo", "SetGuildBankText", "BuyGuildBankTab", "UseContainerItem", "SendChatMessage",
}

function Cliente.Nuevo(datos)
  local yo = setmetatable({
    ahora = 0, relojes = {}, orden = 0, marcos = {}, dicho = {}, pedidos = {}, llegadas = {},
    banco = datos.banco or {}, nombres = datos.nombres or {}, demora = datos.demora or 0.1, tarda = datos.tarda or {},
    guild = datos.guild, sinResponder = datos.sinResponder or {}, tardaEnContar = datos.tardaEnContar or 0,
    sinIcono = datos.sinIcono or {}, soloLaUltima = datos.soloLaUltima,
  }, Cliente)
  yo.global = yo:Global(datos)
  return yo
end

--- Corre lo que tenía que pasar en los próximos segundos.
function Cliente:Pasar(segundos)
  local hasta = self.ahora + segundos
  while true do
    table.sort(self.relojes, function(a, b) return a.cuando < b.cuando or a.cuando == b.cuando and a.orden < b.orden end)
    local reloj = self.relojes[1]
    if not reloj or reloj.cuando > hasta then
      break
    end
    table.remove(self.relojes, 1)
    self.ahora = reloj.cuando
    if not reloj.cancelado then
      reloj.hacer()
    end
  end
  self.ahora = hasta
end

function Cliente:En(segundos, hacer)
  self.orden = self.orden + 1
  local reloj = { cuando = self.ahora + segundos, orden = self.orden, hacer = hacer, Cancel = function(suyo) suyo.cancelado = true end }
  table.insert(self.relojes, reloj)
  return reloj
end

function Cliente:Avisar(evento, ...)
  for _, marco in ipairs(self.marcos) do
    if marco.eventos[evento] then
      marco.guiones.OnEvent(marco, evento, ...)
    end
  end
end

--- Un marco que acepta lo que se le pida y anota lo que después se mira.
function Cliente:Marco()
  local marco = { eventos = {}, guiones = {} }
  function marco.RegisterEvent(_, evento) marco.eventos[evento] = true end
  function marco.SetScript(_, cual, hacer) marco.guiones[cual] = hacer end
  function marco.SetText(_, texto) marco.escrito = texto end
  function marco.Show() marco.visible = true end
  function marco.Hide() marco.visible = false end
  function marco.HighlightText() marco.marcado = true end
  function marco.CreateFontString() return self:Marco() end
  for _, nombre in ipairs({
    "SetSize", "SetPoint", "SetFrameStrata", "SetClampedToScreen", "EnableMouse", "SetMovable", "RegisterForDrag", "StartMoving",
    "StopMovingOrSizing", "SetJustifyH", "SetMultiLine", "SetMaxLetters", "SetAutoFocus", "SetFontObject", "SetWidth",
    "SetScrollChild", "SetFocus",
  }) do
    marco[nombre] = function() end
  end
  return marco
end

function Cliente:Global(datos)
  local yo = self
  local g = {
    string = string, table = table, math = math, pairs = pairs, ipairs = ipairs, type = type, tostring = tostring,
    tonumber = tonumber, select = select, unpack = unpack,
    strtrim = function(texto) return (texto:gsub("^%s+", ""):gsub("%s+$", "")) end,
    print = function(texto) table.insert(yo.dicho, (texto:gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", ""))) end,
    date = function(forma, hora) return os.date("!" .. forma, hora) end,
    GetServerTime = function() return datos.hora + math.floor(yo.ahora) end,
    GetGuildInfo = function() return yo.guild end,
    GetRealmName = function() return datos.reino end,
    GetBuildInfo = function() return "1.60.1", "71619" end,
    GetLocale = function() return "esMX" end,
    UnitName = function() return datos.personaje end,
    C_AddOns = { GetAddOnMetadata = function(nombre, campo) return nombre == "ForjadosSync" and campo == "Version" and datos.version or nil end },
    C_Timer = {
      After = function(segundos, hacer) yo:En(segundos, hacer) end,
      NewTimer = function(segundos, hacer) return yo:En(segundos, hacer) end,
    },
    Enum = { PlayerInteractionType = { GuildBanker = 10 } },
    SlashCmdList = {}, UISpecialFrames = {}, UIParent = {}, ChatFontNormal = {},
    ForjadosSyncDB = datos.guardado,
  }
  g.CreateFrame = function()
    local marco = yo:Marco()
    table.insert(yo.marcos, marco)
    return marco
  end
  g.GetNumGuildBankTabs = function() return yo.ahora >= yo.tardaEnContar and #yo.banco or 0 end
  g.GetCurrentGuildBankTab = function() return datos.aLaVista or 1 end
  g.GetGuildBankTabInfo = function(numero)
    local pestania = yo.banco[numero]
    return pestania.nombre, 134414, not pestania.cerrada, true, 5, 5, false
  end
  g.QueryGuildBankTab = function(numero)
    table.insert(yo.pedidos, numero)
    if not yo.sinResponder[numero] then
      yo:En(yo.demora, function()
        yo.llegadas = yo.soloLaUltima and { [numero] = yo.llegadas[numero] } or yo.llegadas
        yo.llegadas[numero] = yo.llegadas[numero] or yo.ahora
        yo:Avisar("GUILDBANKBAGSLOTS_CHANGED")
      end)
    end
  end
  g.GetGuildBankItemInfo = function(numero, casilla)
    local una = yo.llegadas[numero] and yo.banco[numero].casillas[casilla]
    if una then
      return not yo.sinIcono[una[1]] and 134000 + una[1] % 1000 or nil, una[2], false, false, (yo.nombres[una[1]] or {})[2] or 1
    end
    return nil, 0
  end
  g.GetGuildBankItemLink = function(numero, casilla)
    local una = yo.llegadas[numero] and yo.banco[numero].casillas[casilla]
    if una and yo.ahora >= yo.llegadas[numero] + (yo.tarda[una[1]] or 0) then
      return string.format("|cnIQ1:|Hitem:%d::::::::60:::::|h[%s]|h|r", una[1], (yo.nombres[una[1]] or { "Ítem " .. una[1] })[1])
    end
  end
  for _, nombre in ipairs(PROHIBIDAS) do
    g[nombre] = function() error("El addon llamó a " .. nombre) end
  end
  return setmetatable(g, {
    __index = function(_, nombre)
      if nombre ~= "ForjadosSyncDB" and nombre ~= "GuildBankFrame" then
        error("El cliente no tiene " .. tostring(nombre), 2)
      end
    end,
  })
end

--- Carga el addon como lo hace el juego: los archivos de su .toc, en orden, con su nombre y su tabla.
function Cliente:Cargar(carpeta)
  local suyo = {}
  for renglon in io.lines(carpeta .. "/ForjadosSync.toc") do
    local archivo = renglon:match("^([%w_]+%.lua)%s*$")
    if archivo then
      local codigo = assert(loadfile(carpeta .. "/" .. archivo))
      setfenv(codigo, self.global)
      codigo("ForjadosSync", suyo)
    end
  end
  return suyo
end

function Cliente:Abrir()
  self.llegadas = {}
  self.global.GuildBankFrame = self.global.GuildBankFrame or self:Marco()
  self:Avisar("PLAYER_INTERACTION_MANAGER_FRAME_SHOW", 10)
end

function Cliente:Cerrar()
  self.llegadas = {}
  self:Avisar("PLAYER_INTERACTION_MANAGER_FRAME_HIDE", 10)
end

--- Lo que el juego deja en WTF al salir o con /reload.
function Cliente:Guardado()
  local function Valor(valor, margen)
    if type(valor) == "string" then
      return '"' .. valor:gsub("\\", "\\\\"):gsub('"', '\\"'):gsub("\n", "\\n") .. '"'
    elseif type(valor) ~= "table" then
      return tostring(valor)
    end
    local claves, partes = {}, {}
    for clave in pairs(valor) do
      claves[#claves + 1] = clave
    end
    table.sort(claves, function(a, b) return tostring(a) < tostring(b) end)
    for lugar, clave in ipairs(claves) do
      partes[lugar] = margen .. "[" .. Valor(clave, "") .. "] = " .. Valor(valor[clave], margen .. "\t") .. ",\n"
    end
    return "{\n" .. table.concat(partes) .. margen:sub(2) .. "}"
  end
  return "\nForjadosSyncDB = " .. Valor(self.global.ForjadosSyncDB, "\t") .. "\n"
end

return Cliente
