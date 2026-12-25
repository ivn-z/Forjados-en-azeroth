-- =============================================================================
-- Forjados en Azeroth: la página de inicio
-- =============================================================================
-- El tablón de cada uno: lo que le falta hacer y lo último que hizo, para volver
-- rápido. A quien tiene permisos se le suma lo que la guild espera de él. A los demás
-- no les llega: no es que la web lo esconda, la base no lo manda.
-- =============================================================================

alter table public.gld_respuestas add column reservas_el timestamptz;
comment on column public.gld_respuestas.reservas_el is 'Cuándo avisó que ya hizo sus reservas en softres.it. Vacío: le falta.';

-- Las reservas se hacen en softres.it, que no avisa: lo dice cada uno. Si después cambia
-- de personaje, es otra respuesta y vuelven a faltar.
create function app.gldres_marcar_reservas(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_sesion_vld();
  perform gldeve_abierto_vld(p_gldeve_id);
  update gld_respuestas gldres set reservas_el = now()
  where gldres.gldeve_id = p_gldeve_id
    and gldres.situacion = 'ACTIVO'
    and gldres.respuesta in ('VOY', 'TARDE')
    and gldres.gldper_id in (
      select gldper.id from gld_personajes gldper where gldper.gldmie_id = (select segusu_obtener_gldmie_id()));
  if not found then
    raise exception 'Primero anotate a esa raid.';
  end if;
end $$;

-- Lo último que hizo quien mira, con lo necesario para volver ahí. De cada tipo van las
-- tres últimas: así una tarde de pedidos no tapa todo lo demás. Lo de los officers, solo
-- mientras tenga el permiso: si no, el link no lo dejaría entrar.
create function app.segusu_listar_recientes(p_cuantos integer default 8) returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  with yo as (
    select segusu.id, segusu.usuario, segusu.gldmie_id
    from seg_usuarios segusu
    where segusu.id = (select segusu_obtener_id())),
  raid as (
    select gldeve.id,
           gldeve.created_by,
           gldeve.date_created,
           gldeve.estado = 'ABIERTO' and gldeve.inicio > now() as abierta,
           jsonb_build_object('id', gldeve.id, 'raid', gldrai.nombre, 'icono', gldrai.icono_url, 'inicio', gldeve.inicio) as datos
    from gld_eventos gldeve
    join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
    where gldeve.estado <> 'CANCELADO'),
  hecho (tipo, cuando, datos) as (
    -- Avisar que hizo las reservas también toca la respuesta: esa no es la hora en que respondió.
    select 'RESPUESTA',
           case when gldres.date_modified = gldres.reservas_el then gldres.date_created
                else coalesce(gldres.date_modified, gldres.date_created) end,
           raid.datos || jsonb_build_object('respuesta', gldres.respuesta)
    from gld_respuestas gldres
    join gld_personajes gldper on gldper.id = gldres.gldper_id
    join yo on yo.gldmie_id = gldper.gldmie_id and yo.usuario = coalesce(gldres.modified_by, gldres.created_by)
    join raid on raid.id = gldres.gldeve_id and raid.abierta
    where gldres.situacion = 'ACTIVO'
    union all
    select 'RESERVAS', gldres.reservas_el, raid.datos
    from gld_respuestas gldres
    join gld_personajes gldper on gldper.id = gldres.gldper_id
    join yo on yo.gldmie_id = gldper.gldmie_id
    join raid on raid.id = gldres.gldeve_id and raid.abierta
    where gldres.situacion = 'ACTIVO' and gldres.reservas_el is not null
    union all
    select 'PEDIDO', coalesce(gldbpe.resuelto_el, gldbpe.pedido_el),
           jsonb_build_object('id', gldbpe.id, 'item', gldbpe.item, 'item_en', gldbpe.item_en, 'id_juego', gldbpe.id_juego,
             'calidad', gldbpe.calidad, 'icono', gldbpe.icono_url, 'cantidad', gldbpe.cantidad,
             'entregado', gldbpe.entregado, 'estado', gldbpe.estado)
    from gldbpe_solicitudes_v gldbpe
    join yo on yo.gldmie_id = gldbpe.gldmie_id
    where gldbpe.estado <> 'CANCELADO'
    union all
    select 'FUISTE', gldasi.inicio,
           jsonb_build_object('id', gldasi.gldeve_id, 'raid', gldasi.raid, 'icono', gldasi.icono_url, 'inicio', gldasi.inicio,
             'loot', (select count(*)
                      from gld_loots gldloo
                      join gld_personajes suyo on suyo.id = gldloo.gldper_id and suyo.gldmie_id = yo.gldmie_id
                      where gldloo.gldeve_id = gldasi.gldeve_id and gldloo.situacion = 'ACTIVO'))
    from gldasi_historial_v gldasi
    join yo on yo.gldmie_id = gldasi.gldmie_id
    where gldasi.estado <> 'AUSENTE'
    union all
    select 'PERSONAJE', gldper.date_created,
           jsonb_build_object('id', gldper.id, 'nombre', gldper.nombre, 'clase', gldcla.nombre)
    from gld_personajes gldper
    join gld_clases gldcla on gldcla.id = gldper.gldcla_id
    join yo on yo.gldmie_id = gldper.gldmie_id and yo.usuario = gldper.created_by
    where gldper.situacion = 'ACTIVO' and gldper.es_principal = 'N'
    union all
    select 'ABRISTE', raid.date_created, raid.datos
    from raid
    join yo on yo.usuario = raid.created_by
    where raid.abierta and (select segper_puede('GRUPOS'))
    union all
    select 'GRUPOS', max(gldgru.date_created), raid.datos
    from gld_grupos gldgru
    join yo on yo.usuario = gldgru.created_by
    join raid on raid.id = gldgru.gldeve_id and raid.abierta
    where gldgru.version = 'PUBLICADO' and gldgru.situacion = 'ACTIVO' and (select segper_puede('GRUPOS'))
    group by raid.id, raid.datos
    union all
    select 'ASISTENCIA', max(cargado.cuando), raid.datos
    from (
      select gldeve_id, coalesce(modified_by, created_by) as quien, coalesce(date_modified, date_created) as cuando
      from gld_asistencias where situacion = 'ACTIVO'
      union all
      select gldeve_id, created_by, date_created from gld_loots where situacion = 'ACTIVO') cargado
    join yo on yo.usuario = cargado.quien
    join raid on raid.id = cargado.gldeve_id
    where (select segper_puede('ASISTENCIA'))
    group by raid.id, raid.datos
    union all
    select 'RESOLVISTE', gldbpe.resuelto_el,
           jsonb_build_object('id', gldbpe.id, 'item', gldbpe.item, 'item_en', gldbpe.item_en, 'id_juego', gldbpe.id_juego,
             'calidad', gldbpe.calidad, 'icono', gldbpe.icono_url, 'miembro', gldbpe.miembro,
             'entregado', gldbpe.entregado, 'estado', gldbpe.estado)
    from gldbpe_solicitudes_v gldbpe
    join gld_banco_pedidos pedido on pedido.id = gldbpe.id
    join yo on yo.id = pedido.segusu_id and yo.gldmie_id <> pedido.gldmie_id
    where (select segper_puede('BANCO'))
    union all
    select 'BANCO', gldbmo.date_created, jsonb_build_object('cuantos', count(*))
    from gld_banco_movimientos gldbmo
    join yo on yo.usuario = gldbmo.created_by
    where gldbmo.gldbpe_id is null and gldbmo.situacion = 'ACTIVO' and (select segper_puede('BANCO'))
    group by gldbmo.date_created
    union all
    select 'GENTE', segaud.date_created, jsonb_build_object('nombre', gldmie.nombre, 'accion', segaud.accion)
    from seg_auditorias segaud
    join yo on yo.usuario = segaud.created_by
    join gld_miembros gldmie on gldmie.id = segaud.gldmie_id
    where segaud.accion in ('ALTA', 'BAJA', 'REINGRESO') and (select segper_puede('MIEMBROS')))
  select coalesce(jsonb_agg(ultimo.datos || jsonb_build_object('tipo', ultimo.tipo, 'cuando', ultimo.cuando)
                            order by ultimo.cuando desc, ultimo.tipo), '[]')
  from (
    select numerado.tipo, numerado.cuando, numerado.datos
    from (select hecho.*, row_number() over (partition by hecho.tipo order by hecho.cuando desc) as numero from hecho) numerado
    where numerado.numero <= 3
    order by numerado.cuando desc, numerado.tipo
    limit p_cuantos) ultimo
$$;

-- Las guías que miró quedan anotadas en su dispositivo, no acá: la web manda cuáles son y
-- se devuelven con su nombre.
create function app.pagina_inicio(p_guias bigint[] default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return jsonb_build_object(
    -- De quien es social no se espera que vaya a las raids: se le muestran, pero no le faltan.
    'social', (select gldmie.rango = 'SOCIAL' from gld_miembros gldmie where gldmie.id = (select segusu_obtener_gldmie_id())),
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
    'pedidos', (
      select count(*)
      from gld_banco_pedidos gldbpe
      where gldbpe.gldmie_id = (select segusu_obtener_gldmie_id())
        and gldbpe.estado = 'PENDIENTE' and gldbpe.situacion = 'ACTIVO'),
    'asistencia', (
      select gldasi.porcentaje from gldasi_porcentajes_v gldasi where gldasi.gldmie_id = (select segusu_obtener_gldmie_id())),
    'recientes', segusu_listar_recientes(),
    'guias', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldgui.id, 'nombre', gldgui.nombre, 'seccion', gldgui.seccion, 'icono', gldgui.icono_url)
             order by gldgui.orden), '[]')
      from gld_guias gldgui where gldgui.id = any (p_guias) and gldgui.situacion = 'ACTIVO'),
    'guild', jsonb_strip_nulls(jsonb_build_object(
      'pedidos', case when segper_puede('BANCO') then (
        select jsonb_build_object(
                 'cuantos', count(*),
                 'primeros', coalesce(jsonb_agg(jsonb_build_object(
                     'id', solicitud.id, 'miembro', solicitud.miembro, 'cantidad', solicitud.cantidad, 'item', solicitud.item,
                     'item_en', solicitud.item_en, 'id_juego', solicitud.id_juego, 'calidad', solicitud.calidad,
                     'icono', solicitud.icono_url) order by solicitud.id) filter (where solicitud.numero <= 3), '[]'))
        from (
          select gldbpe.*, row_number() over (order by gldbpe.id) as numero
          from gldbpe_solicitudes_v gldbpe where gldbpe.estado = 'PENDIENTE') solicitud) end,
      -- Los grupos se arman sobre la fecha: antes de los últimos tres días no hace falta avisar.
      'grupos', case when segper_puede('GRUPOS') then (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', gldeve.id, 'raid', gldeve.raid, 'inicio', gldeve.inicio, 'sin_ubicar', falta.cuantos,
                 'por_enviar', falta.por_enviar) order by gldeve.inicio), '[]')
        from gldeve_abiertos_v gldeve
        cross join lateral (
          select count(*) filter (where gente.sin_grupo) as cuantos,
                 coalesce(gldeve.enviado_el < gldeve.publicado_el, gldeve.publicado_el is not null) as por_enviar
          from gldres_anotados_v gente where gente.gldeve_id = gldeve.id) falta
        where gldeve.inicio > now()
          and (falta.por_enviar or (falta.cuantos > 0 and (gldeve.publicado_el is not null or gldeve.inicio < now() + interval '3 days')))) end,
      'asistencia', case when segper_puede('ASISTENCIA') then (
        select coalesce(jsonb_agg(jsonb_build_object('id', gldeve.id, 'raid', gldrai.nombre, 'inicio', gldeve.inicio) order by gldeve.inicio), '[]')
        from gld_eventos gldeve
        join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
        where gldeve.estado = 'ABIERTO' and gldeve.inicio < now()) end,
      'ingresos', case when segper_puede('MIEMBROS') then (
        select coalesce(jsonb_agg(gldmie.nombre order by gldmie.id), '[]')
        from gld_miembros gldmie where gldmie.situacion = 'NUEVO') end)));
end $$;

create function public.pagina_inicio(p_guias bigint[] default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_inicio(p_guias) $$;
create function public.reservas_hechas(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldres_marcar_reservas(p_evento) $$;

revoke all on function app.gldres_marcar_reservas, app.segusu_listar_recientes, app.pagina_inicio, public.pagina_inicio,
  public.reservas_hechas from public, anon, authenticated;
grant execute on function public.pagina_inicio, public.reservas_hechas, app.pagina_inicio, app.gldres_marcar_reservas to authenticated;
