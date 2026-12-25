# Forjados en Azeroth

La web de la guild Forjados en Azeroth, de World of Warcraft: Forever.

- **Inicio**: el tablón de cada uno, con una hoja por cada cosa que le falta hacer y sus solicitudes al banco. Las tareas de la guild le aparecen solo a quien tiene el permiso y cuando hay algo para resolver.
- **Raids**: cada uno se anota con el personaje que quiera, los officers arman los grupos arrastrando y la guild ve lo que se publica. Cada raid tiene su lista de SoftReserve, con lo que reservó cada uno, la asistencia y el loot.
- **Banco de la guild**: lo que hay, los pedidos de cada uno y el registro de todo lo que entra y sale. Se actualiza en una planilla, pegando una lista o trayéndolo del juego con el addon ForjadosSync.
- **Miembros**: altas, bajas, personajes, invitaciones con código, rangos y qué puede hacer cada officer.
- **Historial** de raids y loot, y **guías**.

En español e inglés, para computadora y teléfono.

Está hecha con [Next.js](https://nextjs.org) sobre [Vercel](https://vercel.com) y PostgreSQL sobre [Supabase](https://supabase.com).

## Correrla en tu computadora

Hacen falta Node 22 o más nuevo y Docker.

```bash
npm ci
npx supabase@3.8.0 start       # la base, con sus migraciones y gente inventada
npm run catalogo               # los 20.000 ítems del juego
cp .env.example .env.local     # completalo con la dirección y la clave publicable que mostró el comando anterior
npm run dev
```

La primera cuenta es la del GM y pide un código, que sale de la base:

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "select app.instalacion_codigo()"
```

Con ese código, entrá a `http://localhost:3000/primer-gm`.

## Probarla

```bash
npm run tipos && npm run lint && npm test    # el código
npm run test:base                            # las reglas y los permisos de la base
npm run test:addon                           # el addon, contra un cliente simulado; hace falta Lua 5.1
npm run build && PRUEBA_LOCAL=1 npm run test:web    # la app entera, en computadora y teléfono
```

Las pruebas crean gente, raids y movimientos: solo aceptan una base que esté en la misma máquina. GitHub las corre todas con cada cambio.

## Qué hay en cada carpeta

| Carpeta | Qué tiene |
|---|---|
| `app/` | Las páginas |
| `acciones/` | Lo que cambia algo: corre en el servidor y le pide a la base que lo haga |
| `componentes/`, `estilos/` | Las piezas de la pantalla y su diseño |
| `lib/` | Sesión, idioma, fechas, ítems y la conexión con la base |
| `supabase/migrations/` | La base: tablas, reglas y permisos |
| `addon/` | ForjadosSync, el addon que lee el banco en el juego, y sus pruebas |
| `supabase/tests/`, `pruebas/` | Las pruebas |
| `docs/` | La documentación |

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md): cómo se reparte el trabajo y por qué
- [Base de datos](docs/BASE_DATOS.md): el modelo
- [Seguridad](docs/SEGURIDAD.md): quién puede qué y dónde se controla
- [Puesta en marcha](docs/DEPLOYMENT.md): publicarla, actualizarla, volver atrás y hacer copias
- [ForjadosSync](docs/ADDON_FORJADOSSYNC.md): cómo se usa el addon, qué lee y qué hace la web con eso
- [Migración de los datos](docs/MIGRACION_DATOS.md): cómo traer lo que había en Oracle
- [Auditoría](docs/AUDITORIA_PROYECTO.md): cómo era la app anterior
- [Lo que sigue](docs/ROADMAP.md)

## Lo que no va en este repositorio

Es público, así que acá no hay claves, contraseñas, direcciones de la base ni datos de la guild. Las variables van en Vercel y en el `.env.local` de cada uno, que Git ignora.

World of Warcraft es de Blizzard Entertainment. Este es un proyecto de fans, sin relación con Blizzard. Los íconos y las fichas de los ítems los sirve [Wowhead](https://www.wowhead.com).
