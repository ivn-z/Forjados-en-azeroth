# Seguridad

## Quién puede qué

| | Raider | Officer | GM |
|---|---|---|---|
| Anotarse, pedir al banco, manejar sus personajes, ver raids, banco e historial | Sí | Sí | Sí |
| Abrir raids, armar y publicar grupos | No | Con el permiso Raids y grupos | Sí |
| Cargar el banco, traerlo del juego y resolver pedidos | No | Con el permiso Banco | Sí |
| Aceptar una captura con otro nombre de guild | No | No | Sí |
| Tomar asistencia, cargar loot y logs | No | Con el permiso Asistencia y loot | Sí |
| Invitar, aceptar y dar de baja | No | Con el permiso Altas y bajas | Sí |
| Leer y escribir notas | No | Con el permiso Notas privadas | Sí |
| Dar códigos y bloquear cuentas de raiders | No | Con el permiso Cuentas | Sí |
| Cambiar rangos y permisos, terminar la beta, conectar Discord | No | No | Sí |

La vista previa del GM deja mirar la app como otra persona, pero no hacer nada en su nombre.

**Mientras la beta está abierta**, quien se registra entra como officer con todos los permisos. Se termina desde Miembros, Cuentas y permisos, y cada uno vuelve al rango que tenía.

## Las barreras

1. **La base no se ve desde afuera.** El navegador habla solo con la web. La dirección y la clave publicable están en Vercel, no en el código ni en la página.
2. **Con la clave no alcanza.** Sin sesión se pueden llamar seis funciones, las del ingreso, y ninguna tabla.
3. **Cada función controla.** Mira la sesión, el permiso y que lo pedido sea de quien lo pide.
4. **RLS en todas las tablas.** Las políticas son solo de lectura: escribir en una tabla no lo puede hacer nadie, tampoco el GM.
5. **Lo nuevo nace cerrado.** Una tabla o una función que se agregue no tiene permisos hasta que se le den.

No hay `service_role` ni claves secretas en ningún lado.

## Cuentas

- La contraseña se guarda con bcrypt en Supabase Auth. Lleva 10 caracteres o más y no puede incluir el usuario.
- A los cinco intentos fallidos, la cuenta espera quince minutos.
- El mensaje es siempre el mismo, exista o no el usuario.
- Los códigos sirven una vez y vencen. En la base queda su huella, no el código.
- Las cuentas se crean y se cambian solo desde la app: un disparador rechaza a quien le hable directo al servicio de cuentas.
- Bloquear a alguien, darlo de baja o cambiarle la contraseña cierra sus sesiones en el momento.
- La cookie de la sesión no la puede leer ningún script. Se va al cerrar el navegador, salvo que la persona pida que la recuerden.

## El addon

ForjadosSync no tiene claves ni se conecta a nada: escribe un texto que alguien con el permiso Banco pega en la web. La base lo trata como a cualquier dato de afuera. Revisa la forma, el tamaño y las fechas, y toma solo qué hay en cada casilla: permisos, personas y pedidos no salen nunca de una captura. Lo que se importa es lo que se mostró al revisarla, y cada cambio queda en el registro con el nombre de quien lo hizo.

## softres.it

La base pide solo la lista cuyo link cargó un officer, siempre a softres.it, y no manda nada de la guild. De la respuesta guarda el nombre del personaje y sus ítems; las cuentas de Discord que vienen con ella se descartan. Lo que contesta se trata como cualquier dato de afuera: si no tiene la forma esperada, no se guarda. No cambia nada más que lo que se muestra: ni permisos, ni personas, ni loot.

## La web

La política de contenido deja correr solo los scripts de la app y el de las fichas de Wowhead, que lo carga ella. No se puede mostrar adentro de otro sitio. Los errores técnicos van al registro, no a la pantalla.

## Cómo se comprueba

`supabase/tests/permisos.test.mjs` intenta todo lo que no se debe poder: leer sin sesión, subirse el rango, tocar el banco, ver borradores o notas, usar la cuenta de otro. GitHub lo corre con cada cambio.

## Lo que se ajusta en los paneles

Son cosas de la cuenta de quien administra, no del código:

- **Supabase, Database, Settings, Network Restrictions**: cerrar la conexión directa a PostgreSQL. La web no la usa.
- **Supabase, Authentication, Sign In / Providers**: apagar "Allow new users to sign up".
- **GitHub, Vercel y Supabase**: verificación en dos pasos. Quien entra a cualquiera de las tres maneja la app.

## Si se filtra algo

| Qué | Qué hacer |
|---|---|
| La clave publicable | No abre nada por sí sola. Se cambia en Supabase, Settings, API Keys, y después en Vercel |
| La URL de Discord | Borrar el webhook en Discord, crear otro y conectarlo desde la app |
| La contraseña de alguien | El GM le genera un código. Al usarlo se cierran las otras sesiones |
