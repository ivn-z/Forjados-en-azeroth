-- ForjadosSync: la ventana con el texto para copiar.
local _, suyo = ...

local ventana, boton

local function Crear()
  local marco = CreateFrame("Frame", "ForjadosSyncVentana", UIParent, "BasicFrameTemplateWithInset")
  marco:SetSize(480, 320)
  marco:SetPoint("CENTER")
  marco:SetFrameStrata("DIALOG")
  marco:SetClampedToScreen(true)
  marco:EnableMouse(true)
  marco:SetMovable(true)
  marco:RegisterForDrag("LeftButton")
  marco:SetScript("OnDragStart", marco.StartMoving)
  marco:SetScript("OnDragStop", marco.StopMovingOrSizing)
  table.insert(UISpecialFrames, "ForjadosSyncVentana") -- se cierra con Escape

  local titulo = marco:CreateFontString(nil, "OVERLAY", "GameFontNormal")
  titulo:SetPoint("TOP", 0, -5)
  titulo:SetText("ForjadosSync")

  marco.estado = marco:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
  marco.estado:SetPoint("TOPLEFT", 16, -34)
  marco.estado:SetPoint("TOPRIGHT", -16, -34)
  marco.estado:SetJustifyH("LEFT")

  local pasos = marco:CreateFontString(nil, "OVERLAY", "GameFontNormal")
  pasos:SetPoint("BOTTOMLEFT", 16, 14)
  pasos:SetPoint("BOTTOMRIGHT", -16, 14)
  pasos:SetJustifyH("LEFT")
  pasos:SetText("Copialo con Ctrl+C y pegalo en la web, en Banco > Actualizar > Pegar la captura.")

  local rollo = CreateFrame("ScrollFrame", "ForjadosSyncRollo", marco, "UIPanelScrollFrameTemplate")
  rollo:SetPoint("TOPLEFT", 16, -90)
  rollo:SetPoint("BOTTOMRIGHT", -34, 50)
  local caja = CreateFrame("EditBox", nil, rollo)
  caja:SetMultiLine(true)
  caja:SetMaxLetters(0)
  caja:SetAutoFocus(false)
  caja:SetFontObject(ChatFontNormal)
  caja:SetWidth(425)
  caja:SetScript("OnEscapePressed", function() marco:Hide() end)
  -- Si se escribe algo sin querer, vuelve a como estaba.
  caja:SetScript("OnTextChanged", function(_, escrito)
    if escrito then
      caja:SetText(marco.texto)
      caja:HighlightText()
    end
  end)
  rollo:SetScrollChild(caja)
  marco.caja = caja
  return marco
end

local function Estado(guild)
  local leidas, faltan = 0, {}
  for numero = 1, guild.total do
    if guild.pestanias[numero].hora then
      leidas = leidas + 1
    else
      faltan[#faltan + 1] = suyo.NombreDePestania(guild, numero)
    end
  end
  local texto = string.format("%s, leído el %s con %s. %d de %d pestañas.", guild.hermandad,
    date("%d/%m a las %H:%M", guild.hora), guild.personaje, leidas, guild.total)
  if #faltan > 0 then
    texto = texto .. "\nSin leer: " .. table.concat(faltan, ", ") .. "."
  end
  return texto
end

function suyo.Mostrar()
  local guild = suyo.Guild()
  if not guild then
    suyo.Decir("tu personaje no está en ninguna guild.")
  elseif suyo.Leyendo() then
    suyo.Decir("estoy leyendo el banco. Esperá el aviso y probá de nuevo.")
  elseif not guild.texto then
    suyo.Decir("todavía no leí el banco. Abrilo y esperá el aviso.")
  else
    ventana = ventana or Crear()
    ventana.texto = guild.texto
    ventana.estado:SetText(Estado(guild))
    ventana.caja:SetText(guild.texto)
    ventana:Show()
    ventana.caja:SetFocus()
    ventana.caja:HighlightText()
  end
end

--- Un botón en la ventana del banco, al lado del retrato: ese lugar está libre en todas sus solapas.
--- Si otro addon reemplazó la ventana, queda /forjados.
function suyo.PonerBoton()
  if boton or not GuildBankFrame then
    return
  end
  boton = CreateFrame("Button", nil, GuildBankFrame, "UIPanelButtonTemplate")
  boton:SetSize(150, 21)
  boton:SetPoint("TOPLEFT", 56, -34)
  boton:SetText("Copiar para la web")
  boton:SetScript("OnClick", suyo.Mostrar)
end

SLASH_FORJADOSSYNC1 = "/forjados"
SlashCmdList.FORJADOSSYNC = suyo.Mostrar
