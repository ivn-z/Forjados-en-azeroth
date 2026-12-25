# Puesta en marcha

## Dónde está cada cosa

| | |
|---|---|
| Web | https://forjados-en-azeroth.vercel.app |
| Vercel | Proyecto `forjados-en-azeroth`, funciones en São Paulo (`gru1`) |
| Supabase | Proyecto `forjados-en-azeroth`, en São Paulo (`sa-east-1`), PostgreSQL 17 |
| Código | Este repositorio: `main` es lo publicado; `develop`, lo que viene |

## Variables

Van en Vercel, Settings, Environment Variables. Están en Supabase, Settings, API Keys.

| Variable | Qué es |
|---|---|
| `SUPABASE_URL` | La dirección del proyecto |
| `SUPABASE_PUBLISHABLE_KEY` | La clave publicable |

La app no usa la clave secreta. No la cargues.

## Publicar un cambio

**Con Vercel conectado a GitHub**, que es lo recomendable, cada push a `main` se publica solo. Se conecta una vez: en Vercel, tu cuenta, Settings, Authentication, sumá GitHub; después, en el proyecto, Settings, Git, elegí este repositorio.

**Sin conectarlo**, desde una copia del repositorio:

```bash
npx vercel link      # una sola vez: elegí el proyecto forjados-en-azeroth
npx vercel --prod
```

## Cambiar la base

Cada cambio es un archivo nuevo en `supabase/migrations`. Los que ya se aplicaron no se tocan.

```bash
npx supabase migration new nombre_del_cambio
npx supabase db reset      # prueba todo de cero en la base local
npm run test:base
```

Cuando está probado y en `main`:

```bash
npx supabase link          # una sola vez
npx supabase db push --dry-run
npx supabase db push
```

Nada aplica migraciones solo. Antes de una que borre o transforme datos, hacé una copia.

## El catálogo de ítems

Son 20.256 y van aparte de las migraciones. Desde el editor SQL de Supabase:

```sql
select app.catalogo_cargar('https://forjados-en-azeroth.vercel.app/datos/items.json');
```

Se puede repetir: actualiza solo lo que cambió.

## El primer GM

Desde el editor SQL de Supabase:

```sql
select app.instalacion_codigo();
```

Con ese código, entrá a `/primer-gm`. Sirve una vez, vence a los siete días, y la página desaparece cuando hay un GM.

## La beta abierta

Mientras está abierta, quien se registra entra en el momento y como officer. El GM la termina desde **Miembros, Cuentas y permisos**. También se puede con SQL:

```sql
update public.seg_parametros set valor = 0 where codigo = 'BETA_ABIERTA';
update public.gld_miembros set rango = rango_previo, rango_previo = null where rango_previo is not null;
```

`INGRESOS_MAXIMO`, en la misma tabla, es el tope de cuentas nuevas por día mientras dura: 30.

Mientras dura también se puede dejar vacío el apellido de un personaje: la app le pone Forever y anota que es provisorio (`apellido_provisorio`). Al terminarla el apellido vuelve a ser obligatorio, y a quien le quedó el provisorio se lo pide su tablón. A quien escribió Forever porque se llama así no se le pide nada.

## Volver atrás

- **La web**: en Vercel, Deployments, elegí la versión anterior y tocá Instant Rollback. Tarda segundos.
- **La base**: no se vuelve atrás con un botón. Un cambio que salió mal se corrige con otra migración. Si se perdieron datos, se recuperan de una copia.

## Copias

El plan gratis de Supabase no hace copias automáticas. Desde una computadora con el proyecto enlazado:

```bash
npx supabase db dump -f copia-estructura.sql
npx supabase db dump --data-only -f copia-datos.sql
```

Las copias tienen datos de la guild: guardalas en un lugar privado, nunca en este repositorio.

## Lo que conviene saber del plan gratis

Supabase pausa los proyectos gratis que tienen poca actividad durante una semana, y avisa por mail antes. Se reactivan desde el panel, sin perder nada. Con la guild usándola todos los días no pasa.

## Ambientes

| | Web | Base |
|---|---|---|
| Desarrollo | `npm run dev` | `npx supabase start`, con gente inventada |
| Pruebas | GitHub Actions | Un Supabase entero que se crea y se tira en cada corrida |
| Producción | Vercel | El proyecto de Supabase |

Las versiones previas de Vercel no tienen variables cargadas, así ninguna rama prueba contra los datos reales. Para usarlas, creá otro proyecto de Supabase y cargá sus dos variables solo en Preview.
