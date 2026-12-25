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
| 7. ForjadosSync, el addon | El banco está hecho: [ADDON_FORJADOSSYNC.md](ADDON_FORJADOSSYNC.md). Falta probarlo en el juego. La lista de la guild y las profesiones, pendientes |
| 8. Sincronizador para Windows | Pendiente |
| 9. Gestión de la guild: profesiones, anuncios | Pendiente. Las pestañas del banco ya se ven |
| 10. Optimización | Pendiente |

## Para las fases 7 y 8

Qué deja leer el cliente de World of Warcraft: Forever hay que comprobarlo antes de prometer nada, como se hizo con el banco. Falta la lista de la guild y las profesiones.

Lo que ya está preparado:

- Las reglas viven en la base, así el sincronizador va a usar las mismas que la web: revisar una captura e importarla.
- La captura tiene número de esquema, y el archivo que lee el sincronizador ya lo escribe el addon.
- `app.columnas_comunes` es el molde para las tablas nuevas.

## Otras ideas pendientes

- El oro del banco y quién dejó o sacó cada cosa, leídos del registro del juego.
- DKP: quedó para más adelante.
- Avatares.
- Una base aparte para las versiones previas de Vercel.
