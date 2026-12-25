# ForjadosSync, el addon

Lee el banco de la guild dentro del juego y lo deja escrito para pegarlo en la web, en Banco, Actualizar.

Solo mira. No mueve ítems, no toca el oro, no escribe en el chat de la guild y no se conecta a ningún lado: de lo que lee sale únicamente lo que cada uno copia. No guarda contraseñas ni claves, y la web no le cree nada que no sea qué hay en cada casilla.

## Instalarlo

1. Bajarlo desde la web, en Banco, Actualizar, "Bajar el addon". También está en [`addon/ForjadosSync`](../addon/ForjadosSync).
2. Descomprimirlo en `World of Warcraft\_forever_\Interface\AddOns`. Tiene que quedar `AddOns\ForjadosSync\ForjadosSync.toc`.
3. Entrar al juego. Si ya estaba abierto, `/reload`.

## Usarlo

1. Abrir el banco de la guild y esperar el aviso en el chat: "leí 4 de 4 pestañas".
2. Tocar "Copiar para la web" en la ventana del banco, o escribir `/forjados`. El texto viene marcado: Ctrl+C.
3. En la web, "Pegar la captura". Antes de importar se ve qué sube y qué baja.

En lugar de copiar también se puede elegir el archivo que el juego escribe al salir o con `/reload`: `_forever_\WTF\Account\<cuenta>\SavedVariables\ForjadosSync.lua`.

## Qué se comprobó del juego

Contra los archivos de la interfaz de World of Warcraft: Forever 1.60.1 (compilación 71619, del 22 de diciembre de 2026) y la lista de funciones de la 71139, que publican [Gethe](https://github.com/Gethe/wow-ui-source/tree/forever) y [Ketho](https://github.com/Ketho/BlizzardInterfaceResources/tree/forever):

| Qué | Cómo es en Forever |
|---|---|
| Versión para el `.toc` | `16001` |
| Pestañas | Hasta 8, de 98 casillas: `GetNumGuildBankTabs`, `GetGuildBankTabInfo` |
| Contenido | `QueryGuildBankTab` lo pide y `GUILDBANKBAGSLOTS_CHANGED` avisa que llegó algo, sin decir de qué pestaña |
| Casillas | `GetGuildBankItemInfo` da ícono, cantidad y calidad; `GetGuildBankItemLink`, el vínculo con el número y el nombre |
| Abrir y cerrar el banco | `PLAYER_INTERACTION_MANAGER_FRAME_SHOW` y `_HIDE`, con `Enum.PlayerInteractionType.GuildBanker`. `GUILDBANKFRAME_OPENED` figura en la lista, pero la interfaz no lo usa |
| Funciones que se mudaron | `C_AddOns.GetAddOnMetadata`. La global ya no está |

El addon se probó con un cliente simulado que se porta así ([`addon/pruebas`](../addon/pruebas)). Adentro del juego se usó por primera vez el 25 de diciembre de 2026: una pestaña con 23 casillas, que entró entera a la web. Todavía no se vio en el juego:

- un banco con varias pestañas;
- una pestaña vacía: si el juego no avisa nada al pedirla, va a figurar como no leída;
- una pestaña que el rango no deja ver.

## Cómo lee

Pide las pestañas de a una, empezando por la que está a la vista, y espera el aviso del juego.

- **Una vacía se pregunta dos veces**, porque el primer aviso pudo ser por otra pestaña.
- **Si a un ítem le falta el vínculo**, la pestaña se vuelve a pedir. A la cuarta vez queda como no leída: es mejor que guardarla mal.
- **Las que no se pueden ver** con ese rango se informan y no se piden.
- **Si alguien mueve algo** con el banco abierto, se vuelve a leer. Salvo que la pestaña quede vacía: eso se toma recién al abrir el banco de nuevo, porque también puede ser que el juego la haya soltado.
- **Si se cierra antes de terminar**, queda lo leído y avisa qué faltó.

Cada pestaña guarda su última lectura, con su hora y el personaje. Lo que se leyó otro día va en la captura con la fecha de ese día.

## La captura

Un texto que empieza con `ForjadosSync:` y sigue en JSON:

```json
{
  "esquema": 1, "version": "1.0.0", "juego": "1.60.1", "idioma": "esMX",
  "hermandad": "Forjados en Azeroth", "reino": "", "personaje": "Dromek", "hora": 1798146000, "total": 2,
  "pestanias": [
    { "n": 1, "nombre": "Pociones", "hora": 1798146000, "personaje": "Dromek", "casillas": [[1, 13444, 20], [2, 13444, 5]] },
    { "n": 2, "nombre": "Officers" }
  ],
  "items": { "13444": ["Poción de maná sublime", 1, 134444] }
}
```

| Campo | Qué es |
|---|---|
| `esquema` | La versión de esta forma. Si cambia algo que la web no entendería, sube |
| `hora` | Segundos desde 1970, con la hora del servidor del juego |
| `total` | Cuántas pestañas tiene el banco. Están todas en la lista |
| `pestanias` | Una sin `hora` es una que nadie leyó: no es una vacía |
| `casillas` | Lugar, número del ítem y cantidad |
| `items` | Nombre en el idioma del juego, calidad e ícono. La calidad corrige la del catálogo; lo demás se usa solo para los que no están ahí ni en Wowhead. Uno sin nombre es uno que el juego todavía no había cargado, y su calidad no se toma |

El reino puede venir vacío: Forever a veces no lo informa.

## Qué hace la web

Al revisar no se guarda nada. Al importar, la base (`*_banco_del_juego.sql`):

- controla la sesión, el permiso Banco, la forma, el tamaño, las fechas y que la guild sea la nuestra. Si en el juego se llama distinto, el GM lo confirma una vez;
- cambia **solo las pestañas leídas**, y solo si la lectura es más nueva que la guardada. Repetir una captura no hace nada;
- con **todas las pestañas leídas** alguna vez, deja el banco igual al del juego;
- si **falta alguna**, lo que no está en las leídas queda como estaba, y lo que baja se importa solo si se tilda: lo que falta puede estar en la que nadie leyó;
- deja los ítems leídos con el color que tienen en el juego;
- anota cada diferencia en Movimientos como un recuento de quien la importó;
- guarda la captura entera en `gld_banco_capturas`, completa o no. Lo de ahora está en `gld_banco_pestanias` y `gld_banco_casillas`.

Si mientras se revisa alguien mueve el banco en la web, avisa y muestra de nuevo. También avisa si después de la lectura se anotaron entregas: importar esa captura las desharía.

## Cambiarlo

```bash
npm run test:addon                         # contra el cliente simulado; hace falta Lua 5.1
cd addon && luacheck .                     # el estilo, y que no use nada que el juego no tenga
lua5.1 addon/pruebas/pruebas.lua muestra   # vuelve a escribir la captura de ejemplo que leen las pruebas de la web
```

Para sacar una versión nueva se cambia `## Version` en el `.toc`; el ZIP se arma solo al publicar la web. Cuando el juego se actualiza hay que revisar `## Interface`.

## Lo que sigue

- El oro del banco y el registro del juego: quién dejó y quién sacó cada cosa.
- La lista de la guild y las profesiones.
- El sincronizador para Windows, que lee el archivo solo y evita copiar y pegar.
