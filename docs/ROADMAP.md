# Lo que sigue

Las fases son las de la especificación.

| Fase | Estado |
|---|---|
| 0. Auditoría | Lista: [AUDITORIA_PROYECTO.md](AUDITORIA_PROYECTO.md) |
| 1. GitHub | Listo |
| 2. Supabase | Listo |
| 3. Integración | Lista: la app entera funciona sobre Supabase |
| 4. Vercel | Listo. Falta conectarlo con GitHub para que publique solo |
| 5. Migración de los datos | La herramienta está lista y probada. Los datos se traen cuando se decida: [MIGRACION_DATOS.md](MIGRACION_DATOS.md) |
| 6. Validación | Las pruebas corren con cada cambio |
| 7. ForjadosSync, el addon | Pendiente |
| 8. Sincronizador para Windows | Pendiente |
| 9. Gestión de la guild: profesiones, anuncios, pestañas del banco | Pendiente |
| 10. Optimización | Pendiente |

## Antes de empezar la fase 7

El addon depende de qué deja leer el cliente de World of Warcraft: Forever, y eso hay que comprobarlo en el juego antes de prometer nada: roster, profesiones, pestañas del banco y qué se guarda en SavedVariables. El resultado va en `ADDON_FORJADOSSYNC.md`.

Lo que ya está preparado para esas fases:

- Las reglas viven en la base, así el sincronizador va a usar las mismas que la web.
- `gld_items` tiene el número de cada ítem del juego, que es lo que informa un addon.
- La planilla del banco ya acepta la lista que copian los addons de hoy.
- `app.columnas_comunes` es el molde para las tablas nuevas.

## Otras ideas pendientes

- DKP: quedó para más adelante.
- Avatares.
- Una base aparte para las versiones previas de Vercel.
