-- ForjadosSync: lo que se leyó del banco, escrito como lo entiende la web.
-- La forma está explicada en docs/ADDON_FORJADOSSYNC.md. Si cambia, cambia ESQUEMA.
local NOMBRE, suyo = ...

suyo.ESQUEMA = 1
suyo.VERSION = C_AddOns.GetAddOnMetadata(NOMBRE, "Version") or "?"

local POR_RENGLON = 12 -- casillas; un solo renglón larguísimo traba la caja de texto del juego
local ESPECIALES = { ['"'] = '\\"', ["\\"] = "\\\\", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t" }

local function Cadena(texto)
  local limpio = tostring(texto or ""):gsub('[%c"\\]', function(signo)
    return ESPECIALES[signo] or string.format("\\u%04x", signo:byte())
  end)
  return '"' .. limpio .. '"'
end

local function Casillas(casillas)
  local partes = {}
  for lugar, una in ipairs(casillas) do
    local corte = lugar > 1 and lugar % POR_RENGLON == 1 and "\n" or ""
    partes[lugar] = corte .. string.format("[%d,%d,%d]", una[1], una[2], una[3])
  end
  return "[" .. table.concat(partes, ",") .. "]"
end

--- La captura de una guild. Una pestaña que nunca se leyó va sin hora ni casillas: así la web sabe que falta.
function suyo.Texto(guild)
  local pestanias, items, puestos = {}, {}, {}
  for numero = 1, guild.total do
    local pestania = guild.pestanias[numero]
    local partes = { string.format('{"n":%d,"nombre":%s', numero, Cadena(pestania.nombre)) }
    if pestania.hora then
      partes[2] = string.format(',"hora":%d,"personaje":%s,"casillas":', pestania.hora, Cadena(pestania.personaje))
      partes[3] = Casillas(pestania.casillas)
      for _, una in ipairs(pestania.casillas) do
        local id = una[2]
        local datos = guild.items[id]
        if datos and not puestos[id] then
          puestos[id] = true
          items[#items + 1] = string.format('"%d":[%s,%d,%d]', id, Cadena(datos[1]), datos[2], datos[3])
        end
      end
    end
    pestanias[numero] = table.concat(partes) .. "}"
  end
  return table.concat({
    string.format('ForjadosSync:{"esquema":%d,"version":%s,"juego":%s,"idioma":%s,', suyo.ESQUEMA, Cadena(suyo.VERSION),
      Cadena((GetBuildInfo())), Cadena(GetLocale())),
    string.format('"hermandad":%s,"reino":%s,"personaje":%s,"hora":%d,"total":%d,', Cadena(guild.hermandad),
      Cadena(guild.reino), Cadena(guild.personaje), guild.hora, guild.total),
    '"pestanias":[', table.concat(pestanias, ",\n"), "],",
    '"items":{' .. table.concat(items, ",\n") .. "}}",
  }, "\n")
end
