-- =============================================================================
-- Forjados en Azeroth: el inicio, sin lo último que hizo cada uno
-- =============================================================================
-- El tablón queda con lo que le falta a cada uno y sus pedidos al banco. Lo que hizo
-- antes ya no se muestra, así que tampoco se busca.
-- =============================================================================

drop function public.pagina_inicio(bigint[]);
drop function app.pagina_inicio(bigint[]);
drop function app.segusu_listar_recientes(text[], integer);
drop function app.gldeve_resumir(bigint);

create function app.pagina_inicio() returns jsonb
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
      select coalesce(jsonb_agg(raid.datos || jsonb_build_object('reservo', exists (
               select 1
               from gld_respuestas gldres
               where gldres.gldeve_id = (raid.datos ->> 'id')::bigint
                 and gldres.gldper_id = (raid.datos ->> 'personaje_id')::bigint
                 and gldres.situacion = 'ACTIVO'
                 and gldres.reservas_el is not null)) order by raid.orden), '[]')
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

create function public.pagina_inicio() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_inicio() $$;

revoke all on function app.pagina_inicio, public.pagina_inicio, app.gldbpe_listar_mios from public, anon, authenticated;
grant execute on function public.pagina_inicio, app.pagina_inicio to authenticated;
