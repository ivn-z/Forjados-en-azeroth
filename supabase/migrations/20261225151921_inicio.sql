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

-- Lo que hace falta para nombrar una raid o un pedido y ponerle su ícono.
create function app.gldeve_resumir(p_gldeve_id bigint) returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select jsonb_build_object('id', gldeve.id, 'raid', gldrai.nombre, 'icono', gldrai.icono_url, 'inicio', gldeve.inicio)
  from gld_eventos gldeve
  join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
  where gldeve.id = p_gldeve_id
$$;

create function app.gldbpe_resumir(p_gldbpe_id bigint) returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select jsonb_build_object('id', gldbpe.id, 'item', gldite.nombre, 'item_en', gldite.nombre_en, 'id_juego', gldite.id_juego,
           'calidad', gldite.calidad, 'icono', gldite.icono_url, 'entregado', gldbpe.entregado, 'estado', gldbpe.estado)
  from gld_banco_pedidos gldbpe
  join gld_items gldite on gldite.id = gldbpe.gldite_id
  where gldbpe.id = p_gldbpe_id
$$;

-- Lo último que hizo quien mira, con lo necesario para volver ahí. De cada tipo van las
-- tres últimas: así una tarde de pedidos no tapa todo lo demás. Lo de los officers se
-- busca aparte, y solo lo de los permisos que tenga: sin el permiso, el link no lo
-- dejaría entrar.
create function app.segusu_listar_recientes(p_puede text[], p_cuantos integer default 8) returns jsonb
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_segusu_id  bigint := segusu_obtener_id();
  v_usuario    seg_usuarios.usuario%type;
  v_gldmie_id  bigint;
  v_hechos     jsonb;
begin
  select segusu.usuario, segusu.gldmie_id into v_usuario, v_gldmie_id from seg_usuarios segusu where segusu.id = v_segusu_id;

  select jsonb_agg(hecho.datos || jsonb_build_object('tipo', hecho.tipo, 'cuando', hecho.cuando)) into v_hechos
  from (
    -- Avisar que hizo las reservas también toca la respuesta: esa no es la hora en que respondió.
    (select 'RESPUESTA' as tipo, suya.cuando, suya.datos
     from (
       select case when gldres.date_modified = gldres.reservas_el then gldres.date_created
                   else coalesce(gldres.date_modified, gldres.date_created) end as cuando,
              gldeve_resumir(gldres.gldeve_id) || jsonb_build_object('respuesta', gldres.respuesta) as datos
       from gld_respuestas gldres
       join gld_personajes gldper on gldper.id = gldres.gldper_id and gldper.gldmie_id = v_gldmie_id
       join gld_eventos gldeve on gldeve.id = gldres.gldeve_id and gldeve.estado = 'ABIERTO' and gldeve.inicio > now()
       where gldres.situacion = 'ACTIVO' and coalesce(gldres.modified_by, gldres.created_by) = v_usuario) suya
     order by suya.cuando desc limit 3)
    union all
    (select 'RESERVAS', gldres.reservas_el, gldeve_resumir(gldres.gldeve_id)
     from gld_respuestas gldres
     join gld_personajes gldper on gldper.id = gldres.gldper_id and gldper.gldmie_id = v_gldmie_id
     join gld_eventos gldeve on gldeve.id = gldres.gldeve_id and gldeve.estado = 'ABIERTO' and gldeve.inicio > now()
     where gldres.situacion = 'ACTIVO' and gldres.reservas_el is not null
     order by gldres.reservas_el desc limit 3)
    union all
    (select 'PEDIDO', coalesce(gldbpe.resuelto_el, gldbpe.date_created),
            gldbpe_resumir(gldbpe.id) || jsonb_build_object('cantidad', gldbpe.cantidad)
     from gld_banco_pedidos gldbpe
     where gldbpe.gldmie_id = v_gldmie_id and gldbpe.estado <> 'CANCELADO' and gldbpe.situacion = 'ACTIVO'
     order by coalesce(gldbpe.resuelto_el, gldbpe.date_created) desc limit 3)
    union all
    (select 'FUISTE', max(gldeve.inicio),
            gldeve_resumir(gldeve.id) || jsonb_build_object('loot', (
              select count(*)
              from gld_loots gldloo
              join gld_personajes suyo on suyo.id = gldloo.gldper_id and suyo.gldmie_id = v_gldmie_id
              where gldloo.gldeve_id = gldeve.id and gldloo.situacion = 'ACTIVO'))
     from gld_asistencias gldasi
     join gld_personajes gldper on gldper.id = gldasi.gldper_id and gldper.gldmie_id = v_gldmie_id
     join gld_eventos gldeve on gldeve.id = gldasi.gldeve_id and gldeve.estado = 'CERRADO'
     where gldasi.situacion = 'ACTIVO' and gldasi.estado <> 'AUSENTE'
     group by gldeve.id
     order by max(gldeve.inicio) desc limit 3)
    union all
    (select 'PERSONAJE', gldper.date_created, jsonb_build_object('id', gldper.id, 'nombre', gldper.nombre, 'clase', gldcla.nombre)
     from gld_personajes gldper
     join gld_clases gldcla on gldcla.id = gldper.gldcla_id
     where gldper.gldmie_id = v_gldmie_id and gldper.created_by = v_usuario and gldper.situacion = 'ACTIVO' and gldper.es_principal = 'N'
     order by gldper.date_created desc limit 3)) hecho;
  v_hechos := coalesce(v_hechos, '[]');

  if 'GRUPOS' = any (p_puede) then
    v_hechos := v_hechos || (
      select coalesce(jsonb_agg(hecho.datos || jsonb_build_object('tipo', hecho.tipo, 'cuando', hecho.cuando)), '[]')
      from (
        (select 'ABRISTE' as tipo, gldeve.date_created as cuando, gldeve_resumir(gldeve.id) as datos
         from gld_eventos gldeve
         where gldeve.created_by = v_usuario and gldeve.estado = 'ABIERTO' and gldeve.inicio > now()
         order by gldeve.date_created desc limit 3)
        union all
        (select 'GRUPOS', max(gldgru.date_created), gldeve_resumir(gldgru.gldeve_id)
         from gld_grupos gldgru
         join gld_eventos gldeve on gldeve.id = gldgru.gldeve_id and gldeve.estado = 'ABIERTO' and gldeve.inicio > now()
         where gldgru.version = 'PUBLICADO' and gldgru.situacion = 'ACTIVO' and gldgru.created_by = v_usuario
         group by gldgru.gldeve_id
         order by max(gldgru.date_created) desc limit 3)) hecho);
  end if;

  if 'ASISTENCIA' = any (p_puede) then
    v_hechos := v_hechos || (
      select coalesce(jsonb_agg(gldeve_resumir(cargado.gldeve_id) || jsonb_build_object('tipo', 'ASISTENCIA', 'cuando', cargado.cuando)), '[]')
      from (
        select carga.gldeve_id, max(carga.cuando) as cuando
        from (
          select gldasi.gldeve_id, coalesce(gldasi.date_modified, gldasi.date_created) as cuando
          from gld_asistencias gldasi
          where gldasi.situacion = 'ACTIVO' and coalesce(gldasi.modified_by, gldasi.created_by) = v_usuario
          union all
          select gldloo.gldeve_id, gldloo.date_created
          from gld_loots gldloo where gldloo.situacion = 'ACTIVO' and gldloo.created_by = v_usuario) carga
        join gld_eventos gldeve on gldeve.id = carga.gldeve_id and gldeve.estado <> 'CANCELADO'
        group by carga.gldeve_id
        order by max(carga.cuando) desc limit 3) cargado);
  end if;

  if 'BANCO' = any (p_puede) then
    v_hechos := v_hechos || (
      select coalesce(jsonb_agg(hecho.datos || jsonb_build_object('tipo', hecho.tipo, 'cuando', hecho.cuando)), '[]')
      from (
        (select 'RESOLVISTE' as tipo, gldbpe.resuelto_el as cuando,
                gldbpe_resumir(gldbpe.id) || jsonb_build_object('miembro', gldmie.nombre) as datos
         from gld_banco_pedidos gldbpe
         join gld_miembros gldmie on gldmie.id = gldbpe.gldmie_id
         where gldbpe.segusu_id = v_segusu_id and gldbpe.gldmie_id <> v_gldmie_id and gldbpe.situacion = 'ACTIVO'
         order by gldbpe.resuelto_el desc limit 3)
        union all
        (select 'BANCO', gldbmo.date_created, jsonb_build_object('cuantos', count(*))
         from gld_banco_movimientos gldbmo
         where gldbmo.created_by = v_usuario and gldbmo.gldbpe_id is null and gldbmo.situacion = 'ACTIVO'
         group by gldbmo.date_created
         order by gldbmo.date_created desc limit 3)) hecho);
  end if;

  if 'MIEMBROS' = any (p_puede) then
    v_hechos := v_hechos || (
      select coalesce(jsonb_agg(hecho.datos), '[]')
      from (
        select jsonb_build_object('tipo', 'GENTE', 'cuando', segaud.date_created, 'nombre', gldmie.nombre, 'accion', segaud.accion) as datos
        from seg_auditorias segaud
        join gld_miembros gldmie on gldmie.id = segaud.gldmie_id
        where segaud.created_by = v_usuario and segaud.accion in ('ALTA', 'BAJA', 'REINGRESO')
        order by segaud.date_created desc limit 3) hecho);
  end if;

  return (
    select coalesce(jsonb_agg(ultimo.hecho order by ultimo.cuando desc, ultimo.hecho ->> 'tipo'), '[]')
    from (
      select hecho, (hecho ->> 'cuando')::timestamptz as cuando
      from jsonb_array_elements(v_hechos) hecho
      order by 2 desc, hecho ->> 'tipo' limit p_cuantos) ultimo);
end $$;

-- Las guías que miró quedan anotadas en su dispositivo, no acá: la web manda cuáles son y
-- se devuelven con su nombre.
create function app.pagina_inicio(p_guias bigint[] default null) returns jsonb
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
    'pedidos', (
      select count(*)
      from gld_banco_pedidos gldbpe
      where gldbpe.gldmie_id = v_gldmie_id and gldbpe.estado = 'PENDIENTE' and gldbpe.situacion = 'ACTIVO'),
    'asistencia', (select gldasi.porcentaje from gldasi_porcentajes_v gldasi where gldasi.gldmie_id = v_gldmie_id),
    'recientes', segusu_listar_recientes(v_puede),
    'guias', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldgui.id, 'nombre', gldgui.nombre, 'seccion', gldgui.seccion, 'icono', gldgui.icono_url)
             order by gldgui.orden), '[]')
      from gld_guias gldgui where gldgui.id = any (p_guias) and gldgui.situacion = 'ACTIVO'),
    'guild', v_guild);
end $$;

create function public.pagina_inicio(p_guias bigint[] default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_inicio(p_guias) $$;
create function public.reservas_hechas(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldres_marcar_reservas(p_evento) $$;

revoke all on function app.gldres_marcar_reservas, app.gldeve_resumir, app.gldbpe_resumir, app.segusu_listar_recientes,
  app.pagina_inicio, public.pagina_inicio, public.reservas_hechas from public, anon, authenticated;
grant execute on function public.pagina_inicio, public.reservas_hechas, app.pagina_inicio, app.gldres_marcar_reservas to authenticated;
