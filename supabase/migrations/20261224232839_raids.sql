-- =============================================================================
-- Forjados en Azeroth: raids, anotación, grupos, asistencia y loot
-- =============================================================================

-- --------------------------------------------------------------------- Apoyo
create function app.fecha_larga(p_fecha timestamptz) returns text
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select (array['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'])[extract(dow from hora)::integer + 1]
      || ' ' || extract(day from hora) || ' de '
      || (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
                'noviembre', 'diciembre'])[extract(month from hora)::integer]
      || ', ' || to_char(hora, 'HH24:MI')
  from segpar_obtener_hora(p_fecha) hora
$$;

-- Bloquea el evento y lo devuelve: si dos officers mueven gente a la vez, el
-- segundo espera al primero en lugar de pisarlo.
create function app.gldeve_bloquear(p_id bigint) returns gld_eventos
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldeve gld_eventos;
begin
  select * into v_gldeve from gld_eventos where id = p_id for update;
  if not found then
    raise exception 'Esa raid no existe.';
  end if;
  return v_gldeve;
end $$;

create function app.gldeve_abierto_vld(p_gldeve_id bigint) returns gld_eventos
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldeve gld_eventos := gldeve_bloquear(p_gldeve_id);
begin
  if v_gldeve.estado <> 'ABIERTO' then
    raise exception 'Esa raid ya no está abierta.';
  end if;
  return v_gldeve;
end $$;

-- Lo que exige todo lo que hace un officer sobre una raid abierta.
create function app.gldeve_armar_vld(p_gldeve_id bigint) returns gld_eventos
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('GRUPOS');
  return gldeve_abierto_vld(p_gldeve_id);
end $$;

-- "grupo 2" o, si hay varios cores, "core B, grupo 1".
create function app.gldgru_obtener_lugar(p_gldeve_id bigint, p_grupo integer) returns text
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select case
           when p_grupo is null then null
           when gldeve.cores = 1 then 'grupo ' || p_grupo
           else 'core ' || chr(65 + (p_grupo - 1) / (gldrai.lugares / 5))
             || ', grupo ' || (p_grupo - 1) % (gldrai.lugares / 5) + 1
         end
  from gld_eventos gldeve
  join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
  where gldeve.id = p_gldeve_id
$$;

-- ----------------------------------------------------------------- Anotación
create function app.gldeve_abrir(p_gldrai_id bigint, p_inicio timestamptz, p_cores integer default 1) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_lugares_maximo constant integer := 40;
  v_lugares integer;
  v_id      bigint;
begin
  perform segper_permiso_vld('GRUPOS');
  if p_inicio is null or p_inicio < now() then
    raise exception 'Poné un día y una hora que no hayan pasado.';
  end if;
  select gldrai.lugares into v_lugares
  from gld_raids gldrai
  where gldrai.id = p_gldrai_id and gldrai.situacion = 'ACTIVO';
  if v_lugares is null then
    raise exception 'Elegí una raid de la lista.';
  end if;
  if p_cores is null or p_cores not in (1, 2, 3, 4) then
    raise exception 'Los cores van de 1 a 4.';
  end if;
  if v_lugares * p_cores > c_lugares_maximo then
    raise exception 'Entre todos los cores no pueden ser más de % lugares.', c_lugares_maximo;
  end if;
  insert into gld_eventos (gldrai_id, inicio, cores) values (p_gldrai_id, p_inicio, p_cores) returning id into v_id;
  insert into gld_eventos_cores (gldeve_id, core) select v_id, core from generate_series(1, p_cores) core;
  perform segaud_registrar('RAID_ABIERTA', null, to_char(segpar_obtener_hora(p_inicio), 'DD/MM/YYYY HH24:MI'));
  return v_id;
end $$;

create function app.gldeve_cancelar(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldeve gld_eventos := gldeve_armar_vld(p_gldeve_id);
begin
  update gld_avisos set situacion = 'INACTIVO' where gldeve_id = p_gldeve_id and situacion = 'ACTIVO';
  insert into gld_avisos (gldmie_id, gldeve_id, tipo)
  select distinct gldper.gldmie_id, p_gldeve_id, 'CANCELADA'
  from gld_respuestas gldres
  join gld_personajes gldper on gldper.id = gldres.gldper_id
  where gldres.gldeve_id = p_gldeve_id
    and gldres.situacion = 'ACTIVO'
    and gldres.respuesta in ('VOY', 'TARDE')
    and gldper.gldmie_id <> (select segusu_obtener_gldmie_id());
  update gld_eventos set estado = 'CANCELADO' where id = p_gldeve_id;
  perform segaud_registrar('RAID_CANCELADA', null, to_char(segpar_obtener_hora(v_gldeve.inicio), 'DD/MM/YYYY HH24:MI'));
end $$;

-- Una persona va con un solo personaje: si antes había respondido con otro, esa
-- respuesta queda anulada.
create function app.gldres_guardar(p_gldeve_id bigint, p_gldper_id bigint, p_respuesta text, p_comentario text default null)
returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  update gld_respuestas set situacion = 'ANULADO'
  where gldeve_id = p_gldeve_id
    and gldper_id <> p_gldper_id
    and situacion = 'ACTIVO'
    and gldper_id in (
      select gldper.id
      from gld_personajes gldper
      join gld_personajes elegido on elegido.gldmie_id = gldper.gldmie_id
      where elegido.id = p_gldper_id);
  insert into gld_respuestas (gldeve_id, gldper_id, respuesta, comentario)
  values (p_gldeve_id, p_gldper_id, p_respuesta, limpio(p_comentario))
  on conflict (gldeve_id, gldper_id) do update
  set respuesta = excluded.respuesta, comentario = excluded.comentario, situacion = 'ACTIVO'
  returning id into v_id;
  return v_id;
end $$;

-- Si ya tenía lugar y avisa que no va, sigue en los grupos hasta que el officer lo
-- saque: lo ve marcado en el armado. Sin personaje elegido, va con el principal.
create function app.gldres_anotarse(
  p_gldeve_id bigint, p_respuesta text, p_comentario text default null, p_gldper_id bigint default null) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldper_id bigint;
  v_gldeve    gld_eventos;
begin
  perform segusu_sesion_vld();
  if p_respuesta is null or p_respuesta not in ('VOY', 'TARDE', 'DUDA', 'NO') then
    raise exception 'Elegí una respuesta de la lista.';
  end if;
  select gldper.id into v_gldper_id
  from gld_personajes gldper
  where gldper.gldmie_id = (select segusu_obtener_gldmie_id())
    and (gldper.id = p_gldper_id or (p_gldper_id is null and gldper.es_principal = 'S'))
    and gldper.situacion = 'ACTIVO';
  if v_gldper_id is null then
    raise exception 'Elegí con cuál de tus personajes vas.';
  end if;
  v_gldeve := gldeve_abierto_vld(p_gldeve_id);
  if v_gldeve.inicio < now() then
    raise exception 'Esa raid ya empezó.';
  end if;
  return gldres_guardar(p_gldeve_id, v_gldper_id, p_respuesta, p_comentario);
end $$;

create function app.gldres_anotar_a(p_gldeve_id bigint, p_gldper_id bigint) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldeve_armar_vld(p_gldeve_id);
  perform gldper_elegido_vld(p_gldper_id);
  return gldres_guardar(p_gldeve_id, p_gldper_id, 'VOY');
end $$;

-- Alguien de afuera de la guild. Si ya vino otra vez, es el mismo personaje.
create function app.gldper_sumar_externo(p_gldeve_id bigint, p_nombre text, p_clase text, p_rol text) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  perform gldeve_armar_vld(p_gldeve_id);
  perform gldper_datos_vld(p_nombre, p_rol);
  select max(gldper.id) into v_id
  from gld_personajes gldper
  where gldper.gldmie_id is null
    and gldper.situacion = 'ACTIVO'
    and upper(gldper.nombre) = upper(btrim(p_nombre));
  if v_id is null then
    insert into gld_personajes (nombre, gldcla_id, rol, es_principal)
    values (initcap(btrim(p_nombre)), gldcla_obtener_id(p_clase), p_rol, 'N')
    returning id into v_id;
  end if;
  perform gldres_guardar(p_gldeve_id, v_id, 'VOY');
  return v_id;
exception
  when unique_violation then
    raise exception 'Ese personaje ya es de alguien de la guild.';
end $$;

-- -------------------------------------------------------------------- Grupos
-- Pone a alguien en un lugar del borrador. Si había otro, cambian de lugar. Sin
-- grupo, sale de los grupos. Los lugares viejos quedan anulados, con quién y cuándo.
create function app.gldgru_mover(
  p_gldeve_id bigint, p_gldper_id bigint, p_grupo integer default null, p_posicion integer default null) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_por_grupo constant integer := 5;
  v_gldeve    gld_eventos := gldeve_armar_vld(p_gldeve_id);
  v_origen    gld_grupos;
  v_ocupante  gld_grupos;
begin
  if p_grupo is not null then
    if p_posicion is null
       or p_posicion not between 1 and c_por_grupo
       or (p_grupo - 1) * c_por_grupo + p_posicion not between 1 and v_gldeve.cores * (
            select gldrai.lugares from gld_raids gldrai where gldrai.id = v_gldeve.gldrai_id) then
      raise exception 'Ese lugar no existe en esta raid.';
    end if;
    if not exists (
         select 1
         from gld_respuestas gldres
         where gldres.gldeve_id = p_gldeve_id
           and gldres.gldper_id = p_gldper_id
           and gldres.situacion = 'ACTIVO'
           and gldres.respuesta in ('VOY', 'TARDE')) then
      raise exception 'Primero se tiene que anotar.';
    end if;
  end if;
  select * into v_origen from gld_grupos
  where gldeve_id = p_gldeve_id and version = 'BORRADOR' and situacion = 'ACTIVO' and gldper_id = p_gldper_id;
  select * into v_ocupante from gld_grupos
  where gldeve_id = p_gldeve_id and version = 'BORRADOR' and situacion = 'ACTIVO'
    and grupo = p_grupo and posicion = p_posicion;
  if v_ocupante.id = v_origen.id then
    return;
  end if;
  update gld_grupos set situacion = 'ANULADO' where id in (v_origen.id, v_ocupante.id);
  if p_grupo is null then
    return;
  end if;
  if v_ocupante.id is not null and v_origen.id is not null then
    insert into gld_grupos (gldeve_id, gldper_id, grupo, posicion)
    values (p_gldeve_id, v_ocupante.gldper_id, v_origen.grupo, v_origen.posicion);
  end if;
  insert into gld_grupos (gldeve_id, gldper_id, grupo, posicion) values (p_gldeve_id, p_gldper_id, p_grupo, p_posicion);
end $$;

create function app.gldgru_contar_borrador(p_gldeve_id bigint, p_situacion text) returns bigint
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select count(*)
  from gld_grupos gldgru
  where gldgru.gldeve_id = p_gldeve_id and gldgru.version = 'BORRADOR' and gldgru.situacion = p_situacion
$$;

create function app.gldgru_cambiar_situacion(p_gldeve_id bigint, p_desde text, p_hasta text) returns void
language sql set search_path = app, public, extensions, pg_temp as $$
  update gld_grupos set situacion = p_hasta
  where gldeve_id = p_gldeve_id and version = 'BORRADOR' and situacion = p_desde
$$;

-- El borrador queda INACTIVO, para poder deshacer. Se guarda uno solo. Tocar dos
-- veces "Vaciar" perdería lo que se guardó: por eso avisa.
create function app.gldgru_vaciar(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldeve_armar_vld(p_gldeve_id);
  if gldgru_contar_borrador(p_gldeve_id, 'ACTIVO') = 0 then
    raise exception 'Los grupos ya están vacíos.';
  end if;
  perform gldgru_cambiar_situacion(p_gldeve_id, 'INACTIVO', 'ANULADO');
  perform gldgru_cambiar_situacion(p_gldeve_id, 'ACTIVO', 'INACTIVO');
end $$;

create function app.gldgru_deshacer_vaciado(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldeve_armar_vld(p_gldeve_id);
  if gldgru_contar_borrador(p_gldeve_id, 'INACTIVO') = 0 then
    raise exception 'No hay nada para deshacer.';
  end if;
  perform gldgru_cambiar_situacion(p_gldeve_id, 'ACTIVO', 'ANULADO');
  perform gldgru_cambiar_situacion(p_gldeve_id, 'INACTIVO', 'ACTIVO');
end $$;

-- Deja la versión p_hasta igual a la versión p_desde. Lo que ya coincidía no se
-- toca, así cada fila dice quién la puso y quién la sacó de verdad.
create function app.gldgru_copiar(p_gldeve_id bigint, p_desde text, p_hasta text) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  update gld_grupos gldgru set situacion = 'ANULADO'
  where gldgru.gldeve_id = p_gldeve_id
    and gldgru.version = p_hasta
    and gldgru.situacion = 'ACTIVO'
    and not exists (
      select 1
      from gld_grupos desde
      where desde.gldeve_id = gldgru.gldeve_id
        and desde.version = p_desde
        and desde.situacion = 'ACTIVO'
        and desde.gldper_id = gldgru.gldper_id
        and desde.grupo = gldgru.grupo
        and desde.posicion = gldgru.posicion);
  insert into gld_grupos (gldeve_id, gldper_id, version, grupo, posicion)
  select p_gldeve_id, gldgru.gldper_id, p_hasta, gldgru.grupo, gldgru.posicion
  from gld_grupos gldgru
  where gldgru.gldeve_id = p_gldeve_id
    and gldgru.version = p_desde
    and gldgru.situacion = 'ACTIVO'
    and not exists (
      select 1
      from gld_grupos hasta
      where hasta.gldeve_id = gldgru.gldeve_id
        and hasta.version = p_hasta
        and hasta.situacion = 'ACTIVO'
        and hasta.gldper_id = gldgru.gldper_id);
end $$;

create function app.gldgru_publicar(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldeve_armar_vld(p_gldeve_id);
  if gldgru_contar_borrador(p_gldeve_id, 'ACTIVO') = 0 then
    raise exception 'Todavía no hay nadie en los grupos.';
  end if;
  perform gldgru_copiar(p_gldeve_id, 'BORRADOR', 'PUBLICADO');
  update gld_eventos set publicado_el = now() where id = p_gldeve_id;
end $$;

create function app.gldgru_descartar_cambios(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldeve gld_eventos := gldeve_armar_vld(p_gldeve_id);
begin
  if v_gldeve.publicado_el is null then
    raise exception 'Todavía no publicaste estos grupos.';
  end if;
  perform gldgru_copiar(p_gldeve_id, 'PUBLICADO', 'BORRADOR');
end $$;

-- Quién entra, sale o cambia de grupo entre lo publicado y el borrador.
create function app.gldgru_listar_cambios(p_gldeve_id bigint)
returns table (gldper_id bigint, nombre varchar, antes integer, ahora integer)
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select gldper.id, gldper.nombre,
         max(gldgru.grupo) filter (where gldgru.version = 'PUBLICADO'),
         max(gldgru.grupo) filter (where gldgru.version = 'BORRADOR')
  from gld_grupos gldgru
  join gld_personajes gldper on gldper.id = gldgru.gldper_id
  where gldgru.gldeve_id = p_gldeve_id
    and gldgru.situacion = 'ACTIVO'
  group by gldper.id, gldper.nombre
  having max(gldgru.grupo) filter (where gldgru.version = 'PUBLICADO')
         is distinct from max(gldgru.grupo) filter (where gldgru.version = 'BORRADOR')
$$;

-- El mensaje para la guild. La primera vez, los grupos. Después, primero qué cambió.
create function app.gldgru_obtener_mensaje(p_gldeve_id bigint) returns text
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_salto constant text := chr(10);
  v_gldeve   gld_eventos := gldeve_armar_vld(p_gldeve_id);
  v_titulo   text;
  v_cambios  text;
  v_grupos   text;
  v_banca    text;
  v_reservas text;
begin
  select gldrai.nombre || ', ' || fecha_larga(v_gldeve.inicio) into v_titulo
  from gld_raids gldrai where gldrai.id = v_gldeve.gldrai_id;
  if v_gldeve.enviado_el is not null then
    select string_agg(cambio.nombre || case
             when cambio.antes is null then ' entra al ' || gldgru_obtener_lugar(p_gldeve_id, cambio.ahora)
             when cambio.ahora is null then ' sale del ' || gldgru_obtener_lugar(p_gldeve_id, cambio.antes)
             else ' pasa del ' || gldgru_obtener_lugar(p_gldeve_id, cambio.antes)
               || ' al ' || gldgru_obtener_lugar(p_gldeve_id, cambio.ahora)
           end, c_salto order by cambio.nombre)
    into v_cambios
    from gldgru_listar_cambios(p_gldeve_id) cambio;
  end if;
  select string_agg(upper(left(renglon.lugar, 1)) || substr(renglon.lugar, 2) || ': ' || renglon.nombres, c_salto
                    order by renglon.grupo)
  into v_grupos
  from (
    select gldgru.grupo,
           gldgru_obtener_lugar(p_gldeve_id, gldgru.grupo) as lugar,
           string_agg(gldper.nombre, ', ' order by gldgru.posicion) as nombres
    from gld_grupos gldgru
    join gld_personajes gldper on gldper.id = gldgru.gldper_id
    where gldgru.gldeve_id = p_gldeve_id
      and gldgru.version = 'BORRADOR'
      and gldgru.situacion = 'ACTIVO'
    group by gldgru.grupo) renglon;
  select string_agg(gldper.nombre, ', ' order by gldper.nombre) into v_banca
  from gld_respuestas gldres
  join gld_personajes gldper on gldper.id = gldres.gldper_id
  where gldres.gldeve_id = p_gldeve_id
    and gldres.situacion = 'ACTIVO'
    and gldres.respuesta in ('VOY', 'TARDE')
    and not exists (
      select 1
      from gld_grupos gldgru
      where gldgru.gldeve_id = gldres.gldeve_id
        and gldgru.version = 'BORRADOR'
        and gldgru.situacion = 'ACTIVO'
        and gldgru.gldper_id = gldres.gldper_id);
  select string_agg(case when v_gldeve.cores > 1 then 'SoftReserve del core ' || chr(64 + gldeco.core)
                         else 'SoftReserve' end || ': ' || gldeco.softres_url, c_salto order by gldeco.core)
  into v_reservas
  from gld_eventos_cores gldeco
  where gldeco.gldeve_id = p_gldeve_id
    and gldeco.situacion = 'ACTIVO'
    and gldeco.softres_url is not null;
  return concat(
    case when v_cambios is not null then 'Cambios en ' end, v_titulo, c_salto,
    case when v_cambios is not null then c_salto || v_cambios || c_salto || c_salto || 'Así quedan los grupos' end,
    c_salto || v_grupos,
    c_salto || 'En banca: ' || v_banca,
    c_salto || c_salto || v_reservas);
end $$;

-- Publica lo último y le avisa a quien todavía no sabe su lugar, y a quien le
-- cambió. Un aviso por persona, vaya con el personaje que vaya. Devuelve cuántos.
create function app.gldgru_enviar(p_gldeve_id bigint) returns integer
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldeve    gld_eventos := gldeve_armar_vld(p_gldeve_id);
  v_gldmie_id bigint := segusu_obtener_gldmie_id();
  v_persona   record;
  v_avisos    integer := 0;
begin
  if v_gldeve.publicado_el is null then
    raise exception 'Primero publicá los grupos.';
  end if;
  perform gldgru_copiar(p_gldeve_id, 'BORRADOR', 'PUBLICADO');
  for v_persona in
    select gldper.gldmie_id,
           max(gldgru.grupo) as grupo,
           max(gldavi.id) as gldavi_id,
           max(gldavi.grupo) as grupo_avisado
    from gld_personajes gldper
    join gld_miembros gldmie on gldmie.id = gldper.gldmie_id and gldmie.situacion = 'ACTIVO'
    left join gld_respuestas gldres on gldres.gldeve_id = p_gldeve_id and gldres.gldper_id = gldper.id
         and gldres.situacion = 'ACTIVO' and gldres.respuesta in ('VOY', 'TARDE')
    left join gld_grupos gldgru on gldgru.gldeve_id = p_gldeve_id and gldgru.gldper_id = gldper.id
         and gldgru.situacion = 'ACTIVO' and gldgru.version = 'PUBLICADO'
    left join gld_avisos gldavi on gldavi.gldeve_id = p_gldeve_id and gldavi.gldmie_id = gldper.gldmie_id
         and gldavi.situacion = 'ACTIVO'
    where gldper.situacion = 'ACTIVO'
    group by gldper.gldmie_id
    having (count(gldres.id) > 0 or count(gldgru.id) > 0 or count(gldavi.id) > 0)
       and (count(gldavi.id) = 0 or max(gldavi.grupo) is distinct from max(gldgru.grupo))
  loop
    update gld_avisos set situacion = 'INACTIVO' where id = v_persona.gldavi_id;
    -- Quien envía ya lo sabe: su aviso nace leído.
    insert into gld_avisos (gldmie_id, gldeve_id, tipo, grupo, grupo_anterior, leido_el)
    values (v_persona.gldmie_id, p_gldeve_id, case when v_persona.gldavi_id is null then 'LUGAR' else 'CAMBIO' end,
            v_persona.grupo, v_persona.grupo_avisado, case when v_persona.gldmie_id = v_gldmie_id then now() end);
    v_avisos := v_avisos + case when v_persona.gldmie_id = v_gldmie_id then 0 else 1 end;
  end loop;
  update gld_eventos set publicado_el = now(), enviado_el = now() where id = p_gldeve_id;
  return v_avisos;
end $$;

create function app.gldavi_marcar_leido(p_gldavi_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_sesion_vld();
  update gld_avisos set leido_el = now()
  where id = p_gldavi_id and gldmie_id = (select segusu_obtener_gldmie_id()) and leido_el is null;
end $$;

-- ------------------------------------------------------------------ Reservas
-- Guarda el link público de la lista. El de administrador lleva una clave que deja
-- cambiarla: de lo que peguen se usa solo el código de la raid.
create function app.gldeco_guardar_reservas(p_gldeco_id bigint, p_url text) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_codigo text;
begin
  perform gldeve_armar_vld((
    select gldeco.gldeve_id from gld_eventos_cores gldeco where gldeco.id = p_gldeco_id and gldeco.situacion = 'ACTIVO'));
  if limpio(p_url) is not null then
    v_codigo := (regexp_match(p_url, 'softres\.it/raid/([A-Za-z0-9]{4,40})(?:[^A-Za-z0-9]|$)', 'i'))[1];
    if v_codigo is null then
      raise exception 'Tiene que ser el link de una raid de softres.it, como https://softres.it/raid/Pe9rJE4a.';
    end if;
  end if;
  update gld_eventos_cores set softres_url = 'https://softres.it/raid/' || v_codigo where id = p_gldeco_id;
end $$;

-- ---------------------------------------------------------------- Asistencia
-- Lo que exige todo lo que se carga sobre una raid. Bloquea el evento, así dos
-- officers no cargan lo mismo a la vez.
create function app.gldasi_evento_vld(p_gldeve_id bigint) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('ASISTENCIA');
  if (gldeve_bloquear(p_gldeve_id)).estado = 'CANCELADO' then
    raise exception 'Esa raid se canceló.';
  end if;
end $$;

-- La primera vez anota en qué core jugó, según los grupos publicados.
create function app.gldasi_guardar(p_gldeve_id bigint, p_gldper_id bigint, p_estado text) returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  insert into gld_asistencias (gldeve_id, gldper_id, estado, core)
  values (p_gldeve_id, p_gldper_id, p_estado, coalesce((
    select max((gldgru.grupo - 1) / (gldrai.lugares / 5) + 1)
    from gld_grupos gldgru
    join gld_eventos gldeve on gldeve.id = gldgru.gldeve_id
    join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
    where gldgru.gldeve_id = p_gldeve_id
      and gldgru.version = 'PUBLICADO'
      and gldgru.situacion = 'ACTIVO'
      and gldgru.gldper_id = p_gldper_id), 1))
  on conflict (gldeve_id, gldper_id) do update set estado = excluded.estado, situacion = 'ACTIVO'
  returning id into v_id;
  return v_id;
end $$;

create function app.gldasi_tomar(p_gldeve_id bigint, p_gldper_id bigint, p_estado text) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldasi_evento_vld(p_gldeve_id);
  perform gldper_elegido_vld(p_gldper_id);
  if p_estado is null or p_estado not in ('PRESENTE', 'TARDE', 'BANCA', 'AUSENTE') then
    raise exception 'Elegí un estado de la lista.';
  end if;
  return gldasi_guardar(p_gldeve_id, p_gldper_id, p_estado);
end $$;

-- Anota a los que faltan: en banca si se habían anotado y no entraron en los grupos
-- publicados; si no, ausentes. Cuenta para el personaje con el que se anotó o, si no
-- se anotó, para el principal.
create function app.gldasi_completar_ausentes(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldasi_evento_vld(p_gldeve_id);
  insert into gld_asistencias (gldeve_id, gldper_id, estado, core)
  select p_gldeve_id,
         gldper.id,
         case when gldeve.publicado_el is not null and gldres.id is not null and gldgru.id is null
              then 'BANCA' else 'AUSENTE' end,
         coalesce((gldgru.grupo - 1) / (gldrai.lugares / 5) + 1, 1)
  from gld_eventos gldeve
  join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
  join gld_miembros gldmie on gldmie.situacion = 'ACTIVO' and gldmie.rango <> 'SOCIAL'
       and gldmie.fecha_alta <= segpar_obtener_hora(gldeve.inicio)
  join gld_personajes gldper on gldper.gldmie_id = gldmie.id and gldper.situacion = 'ACTIVO'
  left join gld_respuestas gldres on gldres.gldeve_id = gldeve.id and gldres.gldper_id = gldper.id
       and gldres.situacion = 'ACTIVO' and gldres.respuesta in ('VOY', 'TARDE')
  left join gld_grupos gldgru on gldgru.gldeve_id = gldeve.id and gldgru.gldper_id = gldper.id
       and gldgru.situacion = 'ACTIVO' and gldgru.version = 'PUBLICADO'
  where gldeve.id = p_gldeve_id
    and (gldres.id is not null
         or (gldper.es_principal = 'S' and not exists (
           select 1
           from gld_respuestas otra
           join gld_personajes otro on otro.id = otra.gldper_id
           where otra.gldeve_id = gldeve.id
             and otra.situacion = 'ACTIVO'
             and otra.respuesta in ('VOY', 'TARDE')
             and otro.gldmie_id = gldmie.id)))
    and not exists (
      select 1
      from gld_asistencias gldasi
      join gld_personajes vino on vino.id = gldasi.gldper_id
      where gldasi.gldeve_id = gldeve.id
        and gldasi.situacion = 'ACTIVO'
        and vino.gldmie_id = gldmie.id)
  on conflict (gldeve_id, gldper_id) do update
  set estado = excluded.estado, core = excluded.core, situacion = 'ACTIVO';
end $$;

-- Una lista de nombres, separados por comas o renglones, como la copia un addon.
create function app.gldasi_importar(p_gldeve_id bigint, p_nombres text, out cargados integer, out sin_reconocer text)
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_nombre    text;
  v_cuantos   integer;
  v_gldper_id bigint;
begin
  perform gldasi_evento_vld(p_gldeve_id);
  cargados := 0;
  for v_nombre in
    select btrim(parte)
    from regexp_split_to_table(left(p_nombres, 32000), '[,;\r\n]+') with ordinality partes (parte, orden)
    where btrim(parte) <> ''
    order by orden
  loop
    select count(*), max(gldper.id) into v_cuantos, v_gldper_id
    from gld_personajes gldper
    where gldper.situacion = 'ACTIVO'
      and upper(v_nombre) in (upper(gldper.nombre), upper(concat_ws(' ', gldper.nombre, gldper.apellido)));
    if v_cuantos = 1 then
      perform gldasi_guardar(p_gldeve_id, v_gldper_id, 'PRESENTE');
      cargados := cargados + 1;
    else
      sin_reconocer := left(concat_ws(', ', sin_reconocer, v_nombre), 4000);
    end if;
  end loop;
  if cargados > 0 then
    perform gldasi_completar_ausentes(p_gldeve_id);
  end if;
end $$;

create function app.gldeve_cerrar(p_gldeve_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('ASISTENCIA');
  perform gldeve_abierto_vld(p_gldeve_id);
  perform gldasi_completar_ausentes(p_gldeve_id);
  update gld_eventos set estado = 'CERRADO' where id = p_gldeve_id;
end $$;

-- ------------------------------------------------------------------ Catálogo
-- El ítem que corresponde a lo que cargaron. Si no estaba, lo crea.
create function app.gldite_obtener_id(
  p_nombre   text,
  p_id_juego integer default null,
  p_tipo     text default null,
  p_calidad  text default null,
  p_icono    text default null,
  p_ingles   text default null) returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  if limpio(p_nombre) is null then
    raise exception 'Falta el nombre del ítem.';
  end if;
  select gldite.id into v_id from gld_items gldite where gldite.id_juego = p_id_juego;
  if v_id is null then
    select min(gldite.id) into v_id
    from gld_items gldite
    where upper(btrim(p_nombre)) in (upper(gldite.nombre), upper(gldite.nombre_en))
      and (p_id_juego is null or gldite.id_juego is null);
    -- Uno cargado a mano queda sin su número hasta que alguien lo trae.
    if v_id is not null and p_id_juego is not null then
      update gld_items set id_juego = p_id_juego where id = v_id;
    end if;
  end if;
  if v_id is null then
    insert into gld_items (id_juego, nombre, nombre_en, tipo, calidad, icono_url)
    values (p_id_juego, btrim(p_nombre), limpio(p_ingles), coalesce(p_tipo, 'OTROS'), coalesce(p_calidad, 'COMUN'),
            case when p_icono ~ '^[a-z0-9_-]+$' then
              'https://wow.zamimg.com/images/wow/icons/large/' || p_icono || '.jpg' end)
    returning id into v_id;
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------- Loot y resultado
create function app.gldloo_cargar(
  p_gldeve_id bigint,
  p_gldper_id bigint,
  p_item      text,
  p_calidad   text default 'EPICO',
  p_jefe      text default null,
  p_id_juego  integer default null,
  p_icono     text default null,
  p_ingles    text default null) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  perform gldasi_evento_vld(p_gldeve_id);
  perform gldper_elegido_vld(p_gldper_id);
  insert into gld_loots (gldeve_id, gldper_id, gldite_id, jefe)
  values (p_gldeve_id, p_gldper_id,
          gldite_obtener_id(p_item, p_id_juego, 'EQUIPO', coalesce(p_calidad, 'EPICO'), p_icono, p_ingles), limpio(p_jefe))
  returning id into v_id;
  return v_id;
end $$;

create function app.gldloo_anular(p_gldloo_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('ASISTENCIA');
  update gld_loots set situacion = 'ANULADO' where id = p_gldloo_id and situacion = 'ACTIVO';
  if not found then
    raise exception 'Ese loot ya no está cargado.';
  end if;
end $$;

create function app.gldeco_guardar_resultado(p_gldeve_id bigint, p_core integer, p_jefes_muertos numeric, p_log_url text)
returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_jefes integer;
begin
  perform gldasi_evento_vld(p_gldeve_id);
  select gldrai.jefes into v_jefes
  from gld_eventos gldeve
  join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
  where gldeve.id = p_gldeve_id;
  if p_jefes_muertos not between 0 and v_jefes or p_jefes_muertos <> trunc(p_jefes_muertos) then
    if v_jefes = 1 then
      raise exception 'Esa raid tiene un solo jefe: poné 0 o 1.';
    end if;
    raise exception 'Esa raid tiene % jefes: poné un número entero, de 0 a %.', v_jefes, v_jefes;
  end if;
  if limpio(p_log_url) !~ '^https://([a-z]+\.)?warcraftlogs\.com/' then
    raise exception 'Tiene que ser un link de warcraftlogs.com.';
  end if;
  update gld_eventos_cores set jefes_muertos = p_jefes_muertos, log_url = limpio(p_log_url)
  where gldeve_id = p_gldeve_id and core = p_core;
  if not found then
    raise exception 'Esa raid no tiene ese core.';
  end if;
end $$;
