-- =============================================================================
-- Forjados en Azeroth: el color de los ítems, como lo muestra el juego
-- =============================================================================
-- El catálogo sale de Wowhead y la calidad de alguno puede haber quedado vieja. Al importar
-- una captura, los ítems que se leyeron quedan con la que dio el juego.
-- =============================================================================

-- Nada si no es una de las que existen.
create or replace function app.gldite_calidad_del_juego(p_numero text) returns text
language sql immutable set search_path = app, public, extensions, pg_temp as $$
  select (array['POBRE', 'COMUN', 'POCO_COMUN', 'RARO', 'EPICO', 'LEGENDARIO'])[1 + substring(p_numero from '^[0-5]$')::integer]
$$;

-- La calidad que trae la captura para un ítem. Si vino sin nombre es porque el juego todavía
-- no lo había cargado, y entonces la calidad tampoco vale.
create function app.gldbca_calidad(p_captura jsonb, p_id_juego integer) returns text
language sql immutable set search_path = app, public, extensions, pg_temp as $$
  select gldite_calidad_del_juego(del_juego.dato ->> 1)
  from (select p_captura -> 'items' -> p_id_juego::text as dato) del_juego
  where limpio(del_juego.dato ->> 0) is not null
$$;
revoke all on function app.gldbca_calidad from public, anon, authenticated;

create or replace function app.gldbca_revisar(p_captura jsonb) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('BANCO');
  perform gldbca_vld(p_captura);
  return jsonb_build_object(
    'hermandad', limpio(p_captura ->> 'hermandad'),
    'nuestra', gldbca_es_nuestra(p_captura),
    'completa', gldbca_esta_completa(p_captura),
    'vista', gldbca_vista(p_captura),
    'pestanias', (
      select jsonb_agg(to_jsonb(pestania) order by pestania.numero) from gldbca_pestanias(p_captura) pestania),
    'cambios', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', cambio.gldite_id, 'id_juego', coalesce(gldite.id_juego, cambio.id_juego),
               'nombre', coalesce(gldite.nombre, del_juego.dato ->> 0, 'Ítem ' || cambio.id_juego),
               'nombre_en', coalesce(gldite.nombre_en, gldite.nombre, del_juego.dato ->> 0, 'Ítem ' || cambio.id_juego),
               'calidad', coalesce(gldbca_calidad(p_captura, coalesce(gldite.id_juego, cambio.id_juego)), gldite.calidad, 'COMUN'),
               'tipo', coalesce(gldite.tipo, 'OTROS'), 'icono', gldite.icono_url,
               'habia', cambio.habia, 'cantidad', cambio.cantidad, 'dudoso', cambio.dudoso)
             order by coalesce(gldite.nombre, del_juego.dato ->> 0)), '[]')
      from gldbca_cambios(p_captura) cambio
      left join gld_items gldite on gldite.id = cambio.gldite_id
      cross join lateral (select p_captura -> 'items' -> cambio.id_juego::text as dato) del_juego),
    -- Lo que se entregó o se dejó, según la web, después de que se leyó.
    'movidos', (
      select count(*)
      from gld_banco_movimientos gldbmo
      where gldbmo.situacion = 'ACTIVO'
        and gldbmo.tipo in ('DEPOSITO', 'RETIRO')
        and gldbmo.gldite_id in (select cambio.gldite_id from gldbca_cambios(p_captura) cambio)
        and gldbmo.date_created > (
          select min(pestania.leida_el) from gldbca_pestanias(p_captura) pestania where pestania.nueva)));
end $$;

create or replace function app.gldbca_importar(
  p_captura jsonb, p_vista text, p_nuevos jsonb default '[]', p_dejar jsonb default '[]',
  p_otra_guild boolean default false) returns integer
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldbca_id bigint;
  v_cambio    record;
  v_cuantos   integer := 0;
begin
  perform segper_permiso_vld('BANCO');
  perform gldbca_vld(p_captura);
  if not gldbca_es_nuestra(p_captura) and not (coalesce(p_otra_guild, false) and segusu_es_gm()) then
    raise exception 'Esa captura es de otra guild.';
  end if;
  -- De a una por vez, y sin que nadie mueva el banco en el medio.
  lock table gld_banco_pestanias in share row exclusive mode;
  perform 1 from gld_banco_stocks gldbst where gldbst.situacion = 'ACTIVO' order by gldbst.gldite_id for update;
  if not exists (select 1 from gldbca_pestanias(p_captura) pestania where pestania.nueva) then
    raise exception 'Esa captura no trae nada más nuevo que lo que ya está.';
  end if;
  if p_vista is distinct from gldbca_vista(p_captura) then
    raise exception 'Mientras la revisabas cambió el banco. Volvé a revisarla.';
  end if;

  perform gldite_obtener_id(
            coalesce(limpio(nuevo.nombre), limpio(left(del_juego.dato ->> 0, 120)), 'Ítem ' || falta.id_juego),
            falta.id_juego, nuevo.tipo, coalesce(gldbca_calidad(p_captura, falta.id_juego), nuevo.calidad),
            nuevo.icono, nuevo.ingles)
  from (
    select distinct casilla.id_juego from gldbca_casillas(p_captura) casilla
    where not exists (select 1 from gld_items gldite where gldite.id_juego = casilla.id_juego)) falta
  cross join lateral (select p_captura -> 'items' -> falta.id_juego::text as dato) del_juego
  left join lateral (
    select una.* from jsonb_to_recordset(coalesce(p_nuevos, '[]')) una (
      "idJuego" integer, nombre text, ingles text, calidad text, tipo text, icono text)
    where una."idJuego" = falta.id_juego
    limit 1) nuevo on true;

  update gld_items gldite
  set calidad = suya.calidad
  from (
    select distinto.gldite_id, gldbca_calidad(p_captura, distinto.id_juego) as calidad
    from (select distinct casilla.gldite_id, casilla.id_juego from gldbca_casillas(p_captura) casilla) distinto) suya
  where gldite.id = suya.gldite_id
    and gldite.calidad <> suya.calidad;

  insert into gld_banco_capturas (gldmie_id, hermandad, reino, personaje, leida_el, version, pestanias, leidas, contenido)
  select segusu_obtener_gldmie_id(), left(limpio(p_captura ->> 'hermandad'), 60), left(limpio(p_captura ->> 'reino'), 60),
         left(limpio(p_captura ->> 'personaje'), 60), max(pestania.leida_el) filter (where pestania.nueva),
         left(limpio(p_captura ->> 'version'), 20), count(*), count(*) filter (where pestania.nueva), p_captura
  from gldbca_pestanias(p_captura) pestania
  returning id into v_gldbca_id;

  for v_cambio in
    select cambio.* from gldbca_cambios(p_captura) cambio
    where not coalesce(p_dejar, '[]') @> to_jsonb(cambio.gldite_id)
    order by cambio.gldite_id
  loop
    perform gldbst_asentar('AJUSTE', segusu_obtener_gldmie_id(), v_cambio.gldite_id, v_cambio.cantidad - v_cambio.habia);
    v_cuantos := v_cuantos + 1;
  end loop;

  insert into gld_banco_pestanias (numero, nombre)
  select pestania.numero, pestania.nombre from gldbca_pestanias(p_captura) pestania
  on conflict (numero) where situacion <> 'ANULADO' do update set nombre = excluded.nombre;
  delete from gld_banco_casillas
  where gldbpt_id in (
    select gldbpt.id
    from gldbca_pestanias(p_captura) pestania
    join gld_banco_pestanias gldbpt on gldbpt.numero = pestania.numero and gldbpt.situacion = 'ACTIVO'
    where pestania.nueva);
  insert into gld_banco_casillas (gldbpt_id, casilla, gldite_id, cantidad)
  select gldbpt.id, casilla.casilla, casilla.gldite_id, casilla.cantidad
  from gldbca_casillas(p_captura) casilla
  join gld_banco_pestanias gldbpt on gldbpt.numero = casilla.numero and gldbpt.situacion = 'ACTIVO';
  -- La fecha va última: hasta acá, lo de arriba todavía distingue las pestañas nuevas.
  update gld_banco_pestanias gldbpt
  set gldbca_id = v_gldbca_id, personaje = pestania.personaje, leida_el = pestania.leida_el
  from gldbca_pestanias(p_captura) pestania
  where pestania.nueva
    and gldbpt.numero = pestania.numero
    and gldbpt.situacion = 'ACTIVO';
  return v_cuantos;
end $$;

-- Los que ya se habían leído, con la última captura de cada uno.
update public.gld_items gldite
set calidad = suya.calidad
from (
  select distinct on (leido.id_juego) leido.id_juego, app.gldbca_calidad(gldbca.contenido, leido.id_juego) as calidad
  from public.gld_banco_capturas gldbca
  cross join lateral (
    select numero::integer as id_juego from jsonb_object_keys(gldbca.contenido -> 'items') numero) leido
  order by leido.id_juego, gldbca.leida_el desc) suya
where gldite.id_juego = suya.id_juego
  and gldite.calidad <> suya.calidad;
