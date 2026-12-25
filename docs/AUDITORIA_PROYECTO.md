# Auditoría de la app anterior

Cómo era la aplicación antes de la migración, qué dependía de Oracle y qué se decidió con cada parte.

## Arquitectura

| | |
|---|---|
| Framework | Oracle APEX 26, dentro de la base: no había un frontend ni un servidor aparte |
| Lenguajes | PL/SQL, SQL, JavaScript y CSS propios |
| Base | Oracle Database, en el espacio gratis de oracleapex.com |
| Publicación | A mano: scripts SQL y la exportación de la aplicación |
| Autenticación | Propia, en PL/SQL, con usuario y contraseña (PBKDF2) |
| Variables de entorno | Ninguna |

Tenía 39 páginas, 26 tablas, 28 vistas y 9 paquetes, con unas 6.600 líneas de PL/SQL.

## Funcionalidades

Todas siguen estando. Esta es la correspondencia entre las páginas.

| Página de APEX | En la web nueva |
|---|---|
| Raid, Tu respuesta | `/raid` |
| Armar grupos, Nueva raid, Sumar a alguien de afuera, Enviar los grupos | `/raid/grupos` |
| Asistencia y loot, Pegar los nombres, Cargar loot, Resultado | `/raid/asistencia` |
| SoftReserve, Link de SoftReserve | `/softreserve` |
| Banco, Pedir al banco | `/banco` |
| Mis pedidos | `/banco/pedidos` |
| Movimientos del banco | `/banco/movimientos` |
| Pedidos por resolver, Resolver el pedido | `/banco/resolver` |
| Actualizar el banco | `/banco/actualizar` |
| Miembros, Notas de officers | `/miembros` |
| Altas y bajas, Invitar a alguien, Dar de baja, Aceptar el ingreso | `/miembros/altas` |
| Cuentas y permisos, Cuenta, Discord | `/miembros/cuentas` |
| Historial | `/historial` |
| Guías, Guía | `/guias` |
| Mi cuenta, Personaje, Cambiar la contraseña | `/cuenta` |
| Ingreso, Pedir ingreso, Invitación, Primer GM | `/ingresar`, `/pedir-ingreso`, `/invitacion`, `/primer-gm` |

Las que eran ventanas en APEX siguen siendo ventanas. El inicio, `/`, es nuevo.

## Dependencias de Oracle

| De qué dependía | Para qué | Qué lo reemplaza |
|---|---|---|
| Motor de APEX | Páginas, sesión, menú, validaciones | Next.js |
| `DBMS_CRYPTO` | Contraseñas y códigos | bcrypt de Supabase Auth, y `pgcrypto` |
| `APEX_AUTHENTICATION`, autorizaciones de APEX | Ingreso y permisos | Supabase Auth, y las reglas de `app` |
| `APEX_WEB_SERVICE` | Discord | Extensión `http` |
| `APEX_ERROR` | Mensajes para la persona | `raise exception`, con los mismos textos |
| Archivos estáticos de la aplicación | Diseño, imágenes y letras | `estilos/` y `public/` |
| Procesos AJAX | Buscador, arrastrar, planilla del banco | Acciones de servidor |
| ACL de red | Llegar a Discord | No hace falta |

## Modelo de datos

Está en [BASE_DATOS.md](BASE_DATOS.md). De las 26 tablas quedaron 24: las contraseñas pasaron a Supabase Auth y los errores, a los registros de Vercel y Supabase.

## Riesgos, y qué se hizo con cada uno

| Riesgo | Qué se hizo |
|---|---|
| Que alguna regla cambiara al pasar de PL/SQL a PostgreSQL | Las comprobaciones de la app anterior se corrieron contra las dos bases y se revisó cada diferencia |
| Que alguien pudiera saltearse la web y hablarle a la base | La API ve solo funciones que controlan permisos, y RLS en todas las tablas. Hay pruebas que lo intentan |
| Que las contraseñas no se pudieran traer | Cada uno elige una nueva con un código y conserva su usuario |
| Que repetir la importación duplicara datos | Cada fila traída queda anotada. Hay una prueba que importa dos veces |
| Que la web fuera lenta por la distancia | Web y base en São Paulo, y una sola llamada por página |
| Que el plan gratis se pausara | Está explicado en [DEPLOYMENT.md](DEPLOYMENT.md) |

## Qué se reusó

El diseño entero, las imágenes, las letras, el modelo de datos, el catálogo de ítems, las guías, los textos en los dos idiomas y las comprobaciones. Lo que se escribió de nuevo es lo que APEX generaba, las pantallas, y las reglas, que pasaron de PL/SQL a PL/pgSQL.

El principio de no reconstruir la app no se podía cumplir al pie de la letra: en APEX el frontend no existe como código que se pueda mudar.
