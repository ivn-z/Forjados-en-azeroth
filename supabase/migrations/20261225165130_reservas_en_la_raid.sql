-- =============================================================================
-- Forjados en Azeroth: SoftReserve, adentro de cada raid
-- =============================================================================
-- La raid que se mira trae sus listas de SoftReserve: ya no hay una página aparte. Y
-- cada raid dice si quien mira avisó que hizo sus SR, así se ve igual en el inicio.
-- =============================================================================

create or replace view app.gldeve_abiertos_v as
select gldeve.id,
       gldrai.nombre as raid,
       gldrai.escena,
       gldrai.icono_url,
       gldeve.inicio,
       gldeve.cores,
       gldrai.lugares * gldeve.cores as lugares,
       gldrai.tanques * gldeve.cores as tanques,
       gldrai.healers * gldeve.cores as healers,
       gldrai.dps * gldeve.cores as dps,
       gldeve.publicado_el,
       gldeve.enviado_el,
       (select count(*)
        from public.gld_respuestas gldres
        where gldres.gldeve_id = gldeve.id
          and gldres.situacion = 'ACTIVO'
          and gldres.respuesta in ('VOY', 'TARDE')) as anotados,
       exists (
         select 1
         from public.gld_grupos gldgru
         where gldgru.gldeve_id = gldeve.id
           and gldgru.version = 'BORRADOR'
           and gldgru.situacion = 'INACTIVO') as se_vacio,
       (select count(gldeco.softres_url)
        from public.gld_eventos_cores gldeco
        where gldeco.gldeve_id = gldeve.id and gldeco.situacion = 'ACTIVO') as reservas,
       (select max(gldeco.softres_url)
        from public.gld_eventos_cores gldeco
        where gldeco.gldeve_id = gldeve.id and gldeco.situacion = 'ACTIVO') as softres_url,
       (select app.gldgru_obtener_lugar(gldeve.id, max(gldgru.grupo))
        from public.gld_grupos gldgru
        join public.gld_personajes gldper on gldper.id = gldgru.gldper_id
        where gldgru.gldeve_id = gldeve.id
          and gldgru.version = 'PUBLICADO'
          and gldgru.situacion = 'ACTIVO'
          and gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())) as mi_lugar,
       mia.respuesta as mi_respuesta,
       mia.comentario as mi_comentario,
       mia.gldper_id as mi_gldper_id,
       mia.nombre as mi_personaje,
       mia.clase as mi_clase,
       mia.rol as mi_rol,
       mia.reservas_el is not null as reservo
from public.gld_eventos gldeve
join public.gld_raids gldrai on gldrai.id = gldeve.gldrai_id
left join (
  select gldres.gldeve_id, gldres.respuesta, gldres.comentario, gldres.gldper_id, gldper.nombre, gldper.rol,
         gldcla.nombre as clase, gldres.reservas_el
  from public.gld_respuestas gldres
  join public.gld_personajes gldper on gldper.id = gldres.gldper_id
  join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
  where gldres.situacion = 'ACTIVO'
    and gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())) mia on mia.gldeve_id = gldeve.id
where gldeve.estado = 'ABIERTO';

create or replace function app.gldeve_listar() returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', gldeve.id,
           'raid', gldeve.raid,
           'escena', gldeve.escena,
           'icono', gldeve.icono_url,
           'inicio', gldeve.inicio,
           'publicado', gldeve.publicado_el is not null,
           'enviado', gldeve.enviado_el is not null,
           'por_enviar', coalesce(gldeve.enviado_el < gldeve.publicado_el, gldeve.publicado_el is not null),
           'se_vacio', gldeve.se_vacio,
           'anotados', gldeve.anotados,
           'lugares', gldeve.lugares,
           'respuesta', gldeve.mi_respuesta,
           'comentario', gldeve.mi_comentario,
           'personaje_id', gldeve.mi_gldper_id,
           'personaje', gldeve.mi_personaje,
           'clase', gldeve.mi_clase,
           'rol', gldeve.mi_rol,
           'lugar', gldeve.mi_lugar,
           'reservas', gldeve.reservas,
           'softres', gldeve.softres_url,
           'reservo', gldeve.reservo)
         order by gldeve.inicio, gldeve.id), '[]')
  from gldeve_abiertos_v gldeve
$$;

create or replace function app.pagina_raid(p_evento bigint default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_elegida bigint;
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  v_elegida := gldeve_elegir(p_evento);
  return jsonb_build_object(
    'raids', gldeve_listar(),
    'elegida', v_elegida,
    'avisos', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldavi.id, 'texto', gldavi.texto, 'raid', gldavi.raid, 'inicio', gldavi.inicio)
             order by gldavi.inicio), '[]')
      from gldavi_pendientes_v gldavi),
    'tablero', (
      select gldgru_obtener_tablero(gldeve.id, 'PUBLICADO')
      from gld_eventos gldeve where gldeve.id = v_elegida and gldeve.publicado_el is not null),
    'cupos', (
      select jsonb_build_object('TANQUE', gldeve.tanques, 'HEALER', gldeve.healers, 'DPS', gldeve.dps)
      from gldeve_abiertos_v gldeve where gldeve.id = v_elegida),
    'anotados', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gente.gldper_id, 'nombre', gente.nombre, 'rol', gente.rol, 'clase', gente.clase,
               'tarde', gente.respuesta = 'TARDE')
             order by gente.clase, gente.nombre), '[]')
      from gldres_anotados_v gente
      where gente.gldeve_id = v_elegida and gente.respuesta in ('VOY', 'TARDE')),
    'reservas', (
      select coalesce(jsonb_agg(jsonb_build_object('id', reserva.id, 'nombre', reserva.nombre, 'softres', reserva.softres_url)
                                order by reserva.core), '[]')
      from gldeco_reservas_v reserva where reserva.gldeve_id = v_elegida),
    'personajes', gldper_mios(),
    'opciones', case when segper_puede('GRUPOS') then (
      select jsonb_agg(jsonb_build_object('id', gldrai.id, 'nombre', gldrai.nombre, 'lugares', gldrai.lugares)
                       order by gldrai.nombre)
      from gld_raids gldrai where gldrai.situacion = 'ACTIVO') end);
end $$;

create or replace function app.pagina_inicio() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie_id  bigint := segusu_obtener_gldmie_id();
  v_puede      text[];
  v_guild      jsonb := '{}';
begin
  if v_gldmie_id is null then
    return null;
  end if;
  select coalesce(array_agg(codigo), '{}') into v_puede
  from unnest(array['BANCO', 'GRUPOS', 'ASISTENCIA', 'MIEMBROS']) codigo where segper_puede(codigo);

  if 'BANCO' = any (v_puede) then
    v_guild := v_guild || jsonb_build_object('pedidos', (
      select jsonb_build_object(
               'cuantos', count(*),
               'primeros', coalesce(jsonb_agg(gldbpe_resumir(espera.id) || jsonb_build_object('miembro', espera.miembro, 'cantidad', espera.cantidad)
                 order by espera.id) filter (where espera.numero <= 3), '[]'))
      from (
        select gldbpe.id, gldbpe.cantidad, gldmie.nombre as miembro, row_number() over (order by gldbpe.id) as numero
        from gld_banco_pedidos gldbpe
        join gld_miembros gldmie on gldmie.id = gldbpe.gldmie_id
        where gldbpe.estado = 'PENDIENTE' and gldbpe.situacion = 'ACTIVO') espera));
  end if;

  -- Los grupos se arman sobre la fecha: antes de los últimos tres días no hace falta avisar.
  if 'GRUPOS' = any (v_puede) then
    v_guild := v_guild || jsonb_build_object('grupos', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldeve.id, 'raid', gldeve.raid, 'inicio', gldeve.inicio, 'sin_ubicar', falta.cuantos,
               'por_enviar', falta.por_enviar) order by gldeve.inicio), '[]')
      from gldeve_abiertos_v gldeve
      cross join lateral (
        select count(*) filter (where gente.sin_grupo) as cuantos,
               coalesce(gldeve.enviado_el < gldeve.publicado_el, gldeve.publicado_el is not null) as por_enviar
        from gldres_anotados_v gente where gente.gldeve_id = gldeve.id) falta
      where gldeve.inicio > now()
        and (falta.por_enviar or (falta.cuantos > 0 and (gldeve.publicado_el is not null or gldeve.inicio < now() + interval '3 days')))));
  end if;

  if 'ASISTENCIA' = any (v_puede) then
    v_guild := v_guild || jsonb_build_object('asistencia', (
      select coalesce(jsonb_agg(jsonb_build_object('id', gldeve.id, 'raid', gldrai.nombre, 'inicio', gldeve.inicio) order by gldeve.inicio), '[]')
      from gld_eventos gldeve
      join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
      where gldeve.estado = 'ABIERTO' and gldeve.inicio < now()));
  end if;

  if 'MIEMBROS' = any (v_puede) then
    v_guild := v_guild || jsonb_build_object('ingresos', (
      select coalesce(jsonb_agg(gldmie.nombre order by gldmie.id), '[]')
      from gld_miembros gldmie where gldmie.situacion = 'NUEVO'));
  end if;

  return jsonb_build_object(
    -- De quien es social no se espera que vaya a las raids: se le muestran, pero no le faltan.
    'social', (select gldmie.rango = 'SOCIAL' from gld_miembros gldmie where gldmie.id = v_gldmie_id),
    'raids', (
      select coalesce(jsonb_agg(raid.datos order by raid.orden), '[]')
      from jsonb_array_elements(gldeve_listar()) with ordinality raid (datos, orden)
      where (raid.datos ->> 'inicio')::timestamptz > now()),
    'avisos', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldavi.id, 'texto', gldavi.texto, 'raid', gldavi.raid, 'inicio', gldavi.inicio)
             order by gldavi.inicio), '[]')
      from gldavi_pendientes_v gldavi),
    'personajes', gldper_mios(),
    'mios', gldbpe_listar_mios(),
    'guild', v_guild);
end $$;
