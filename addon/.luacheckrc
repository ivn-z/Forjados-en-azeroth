std = "lua51"
max_line_length = 160
exclude_files = { "pruebas/ForjadosSync.lua" }
files["ForjadosSync"] = {
  globals = { "ForjadosSyncDB", "SLASH_FORJADOSSYNC1", "SlashCmdList", "UISpecialFrames" },
  -- Cada una está comprobada en la API de 1.60.1 (docs/ADDON_FORJADOSSYNC.md).
  read_globals = {
    "C_AddOns", "C_Timer", "ChatFontNormal", "CreateFrame", "Enum", "GetBuildInfo", "GetCurrentGuildBankTab", "GetGuildBankItemInfo",
    "GetGuildBankItemLink", "GetGuildBankTabInfo", "GetGuildInfo", "GetLocale", "GetNumGuildBankTabs", "GetRealmName", "GetServerTime",
    "GuildBankFrame", "QueryGuildBankTab", "UIParent", "UnitName", "date", "strtrim",
  },
}
