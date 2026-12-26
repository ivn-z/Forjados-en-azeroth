# Arquitectura

```text
 Navegador ──────────► Next.js en Vercel ──────────► Supabase
 (nunca habla           São Paulo (gru1)              São Paulo (sa-east-1)
  con la base)          páginas y acciones            Auth: las sesiones
                        la sesión en una cookie       API: solo las funciones de public
      │                                               PostgreSQL: tablas y reglas
      └──► Wowhead: íconos y fichas de los ítems                 │
      ▲ └──► wowfguides.com y softres.it: links                  ├──► softres.it: quién reservó y qué
      │                                                          └──► Discord, si el GM lo conecta
      │
 ForjadosSync, en el juego: el texto que se copia y se pega en Banco, Actualizar
```

## Cómo se reparte el trabajo

**La base decide.** Quién puede qué, y qué queda guardado, está en PostgreSQL. La web muestra y pide; no controla nada por su cuenta. Un botón que falta en la pantalla es comodidad, no seguridad.

**Dos esquemas.** `app` tiene las reglas y no está expuesto. `public` tiene las tablas y 76 funciones de una línea, las puertas, que le pasan cada pedido a su regla. La API de Supabase ve solo las puertas.

**Una página, una llamada.** Cada pantalla pide todo lo suyo con una sola función (`pagina_raid`, `pagina_banco`...). Así responde rápido aunque la base esté lejos de quien mira.

**El inicio es de cada uno.** `pagina_inicio` arma el tablón con lo que le falta a quien mira y sus solicitudes al banco: las que esperan y las respuestas que todavía no vio. Lo que la guild espera de los officers sale solo para quien tiene el permiso: a los demás no les llega, ni escondido.

**El navegador no conoce Supabase.** La dirección y la clave publicable están solo en el servidor de Vercel. La sesión viaja en una cookie que ningún script puede leer.

## Qué hay en cada lado

| Parte | Dónde | Detalle |
|---|---|---|
| Páginas | `app/` | Se arman en el servidor. `(ingreso)` es lo que se ve sin entrar; `(guild)`, lo demás |
| Lo que cambia algo | `acciones/` | Acciones de servidor: llaman a una puerta y devuelven qué pasó |
| Sesión | `proxy.ts`, `lib/supabase.ts` | La renueva antes de cada página y manda al ingreso a quien no entró |
| Reglas | `supabase/migrations/*_cuentas.sql`, `*_raids.sql`, `*_miembros_banco.sql` | |
| El banco del juego | `addon/ForjadosSync`, `*_banco_del_juego.sql` | [Cómo funciona](ADDON_FORJADOSSYNC.md) |
| Qué ve cada uno | `*_vistas.sql`, `*_paginas.sql` | |
| Permisos de la API | `*_api.sql`, `*_rls.sql` | |

## Decisiones

| Decisión | Por qué |
|---|---|
| Next.js | La app de APEX no tenía un frontend aparte: APEX lo generaba. Había que escribirlo, y es lo que mejor anda en Vercel |
| Mismo modelo y mismos nombres que en Oracle | Permite comparar las dos apps regla por regla y traer los datos sin traducirlos |
| Reglas en la base y no en el servidor de la web | Son las mismas que ya estaban probadas en PL/SQL, y valen también para el addon y el sincronizador que vienen después |
| Sin `service_role` | No hace falta en ningún lado. Lo que no existe no se filtra |
| Usuario en lugar de correo | Así entraba la guild. Por dentro cada cuenta tiene una dirección de relleno, `usuario@forjados.invalid`, que no puede ser de nadie |
| São Paulo | La guild juega desde Argentina, y la web y la base tienen que estar juntas |

## Pasar de una página a otra

Al acercar el puntero o apoyar el dedo en un link, la página de destino ya se empieza a pedir (`componentes/enlace.tsx`). El cambio se anima con las transiciones del navegador (`componentes/pasos.tsx`; los tiempos, al final de `estilos/base.css`): menos de tres décimas, y nada si la persona pidió menos movimiento.

## Las reservas de softres.it

Cada lista de softres.it se puede pedir como datos con solo tener su link: con qué nombre se anotó cada uno y qué ítems eligió. La base la lee y guarda la última lectura en `gld_reservas`; las páginas muestran esa, así que no esperan a softres.it.

- **Cuándo se lee**: al abrir la raid, al volver a la pestaña después de reservar, al guardar el link y al tocar "Ya los hice" (`componentes/raid/al-dia.tsx`). Cada lista, como mucho cada dos minutos, la mire quien la mire. Quien vuelve de reservar espera cinco segundos.
- **Quién es cada uno**: se compara el nombre sin tildes, mayúsculas ni reino. Si falta el apellido de un lado o del otro alcanza con el nombre, salvo que haya dos iguales. El Forever que pone la app en la beta es como si faltara. También vale otro personaje de la misma persona.
- **Lo que no se puede saber**: si la lista está escondida se ve quién reservó, pero no qué. A quien usó un nombre que no es el de su personaje no se lo reconoce: le aparece a quien arma la raid y siempre queda "Ya los hice".

softres.it no publica esto como una API, así que puede cambiar sin aviso. Si pasa, queda lo último que se leyó y lo demás sigue igual. Para dejar de leer:

```sql
update public.seg_parametros set valor = 0 where codigo = 'SOFTRES_SEGUNDOS';
```

## Idiomas

La página y los ítems tienen cada uno su idioma, guardado en una cookie. Los textos se escriben en español en el código y `lib/idioma/ingles.ts` tiene la traducción. Una prueba falla si a algún texto, de la web o de la base, le falta la suya.

## Fechas

La base guarda todo en UTC. Todos los horarios se muestran y se cargan en la hora del servidor del juego, y la sección de raids tiene su reloj a la vista. La conversión está en `lib/fechas.ts` y en `app.segpar_obtener_hora`; una prueba falla si no dicen lo mismo.

Blizzard no publica qué huso usa World of Warcraft: Forever. El reloj del juego marca la hora del centro de Estados Unidos (`America/Chicago`): tres horas menos que Argentina, o dos entre marzo y noviembre, cuando allá adelantan el reloj. Si algún día el juego y la web no coinciden, el huso se cambia en esos dos lugares, y las raids ya abiertas siguen siendo en el mismo momento.

## Lo que se usa de afuera

| Servicio | Para qué | Si se cae |
|---|---|---|
| Wowhead | Íconos y fichas de los ítems | Quedan los nombres |
| wowfguides.com | Las guías | La sección de guías |
| softres.it | Las reservas: la app guarda el link y lee quién reservó y qué | Queda lo último que se leyó |
| Discord | Publicar los grupos en un canal | Avisa y sigue: los avisos de la app salen igual |
