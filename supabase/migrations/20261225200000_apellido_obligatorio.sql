-- =============================================================================
-- Forjados en Azeroth: el apellido del personaje es obligatorio
-- =============================================================================
-- En el juego cada personaje tiene nombre y apellido, y con los dos se lo reconoce sin
-- dudas en softres.it. Desde ahora no se carga ni se corrige un personaje sin apellido,
-- tampoco el de alguien de afuera. Los que ya estaban sin él siguen andando: a cada uno
-- se lo pide su tablón.
-- =============================================================================

create function app.gldper_datos_vld(p_nombre text, p_apellido text, p_rol text) returns void
language plpgsql immutable set search_path = app, public, extensions, pg_temp as $$
begin
  if limpio(p_nombre) is null then
    raise exception 'Falta el nombre del personaje.';
  end if;
  -- Un guion o un punto no son un apellido.
  if coalesce(p_apellido, '') !~ '[[:alpha:]]{2}' then
    raise exception 'Falta el apellido del personaje.';
  end if;
  if p_rol is null or p_rol not in ('TANQUE', 'HEALER', 'DPS') then
    raise exception 'Elegí un rol de la lista.';
  end if;
end $$;

create or replace function app.segusu_registrar(
  p_usuario   text,
  p_clave     text,
  p_personaje text,
  p_apellido  text,
  p_clase     text,
  p_rol       text,
  p_mensaje   text default null,
  p_discord   text default null) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_maximo    bigint := segpar_obtener('INGRESOS_MAXIMO');
  v_gldmie_id bigint;
begin
  perform segusu_usuario_vld(btrim(p_usuario));
  perform segcre_clave_vld(btrim(p_usuario), p_clave);
  perform gldper_datos_vld(p_personaje, p_apellido, p_rol);
  if (select count(*) from gld_miembros gldmie where gldmie.situacion = 'NUEVO') >= v_maximo then
    raise exception 'Hay demasiados pedidos sin responder. Escribile a un officer por Discord.';
  end if;
  -- En la beta nadie espera respuesta: el tope es por día.
  if segpar_es_beta()
     and (select count(*) from seg_usuarios segusu where segusu.date_created > now() - interval '1 day') >= v_maximo then
    raise exception 'Hoy ya se sumó demasiada gente. Probá mañana, o escribile a un officer por Discord.';
  end if;
  v_gldmie_id := segusu_crear_persona('PRUEBA', 'NUEVO', p_usuario, p_clave, p_personaje, p_apellido, p_clase, p_rol,
                                      p_mensaje, p_discord);
  if segpar_es_beta() then
    perform segusu_sumar_a_beta(v_gldmie_id);
  end if;
  return v_gldmie_id;
end $$;

create or replace function app.segusu_crear_gm(
  p_codigo    text,
  p_usuario   text,
  p_clave     text,
  p_personaje text,
  p_apellido  text,
  p_clase     text,
  p_rol       text) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if gldmie_hay_gm() then
    raise exception 'La guild ya tiene GM.';
  end if;
  perform segusu_usuario_vld(btrim(p_usuario));
  perform segcre_clave_vld(btrim(p_usuario), p_clave);
  perform gldper_datos_vld(p_personaje, p_apellido, p_rol);
  delete from instalacion where id = 1 and codigo_hash = segcod_resumir(p_codigo) and vence_el > now();
  if not found then
    raise exception 'El código no es válido o ya venció.';
  end if;
  return segusu_crear_persona('GM', 'ACTIVO', p_usuario, p_clave, p_personaje, p_apellido, p_clase, p_rol);
end $$;

-- Alguien de afuera que ya vino a una raid. A quien se cargó cuando el apellido no hacía
-- falta se lo reconoce por el nombre.
create function app.gldper_buscar_externo(p_nombre text, p_apellido text) returns bigint
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select gldper.id
  from gld_personajes gldper
  where gldper.gldmie_id is null
    and gldper.situacion = 'ACTIVO'
    and upper(gldper.nombre) = upper(btrim(p_nombre))
    and (gldper.apellido is null or upper(gldper.apellido) = upper(btrim(p_apellido)))
  order by gldper.apellido is null, gldper.id desc
  limit 1
$$;

-- Le suma un personaje a un miembro. Si había venido a una raid como externo, ya
-- estaba cargado sin dueño: pasa a ser suyo, con lo que jugó.
create or replace function app.gldper_sumar(
  p_gldmie_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text, p_es_principal boolean, p_externo boolean)
returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_nombre    text   := initcap(btrim(p_nombre));
  v_apellido  text   := initcap(btrim(p_apellido));
  v_gldcla_id bigint := gldcla_obtener_id(p_clase);
  v_principal text   := case when p_es_principal then 'S' else 'N' end;
  v_id        bigint := case when p_externo then gldper_buscar_externo(p_nombre, p_apellido) end;
begin
  if v_id is null then
    insert into gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal)
    values (p_gldmie_id, v_gldcla_id, v_nombre, v_apellido, p_rol, v_principal)
    returning id into v_id;
  else
    update gld_personajes
    set gldmie_id = p_gldmie_id, gldcla_id = v_gldcla_id, apellido = v_apellido, rol = p_rol, es_principal = v_principal
    where id = v_id;
  end if;
  return v_id;
exception
  when unique_violation then
    raise exception '% ya está cargado.', concat_ws(' ', v_nombre, v_apellido);
end $$;

create or replace function app.gldmie_invitar(
  p_personajes jsonb, p_rango text default 'RAIDER', p_gldmie_id bigint default null,
  out codigo text, out vence_el timestamptz, out gldmie_id bigint)
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_maximo    constant integer := 10;
  v_cuantos   integer := jsonb_array_length(coalesce(p_personajes, '[]'));
  v_tenia     integer;
  v_personaje record;
begin
  if p_gldmie_id is null then
    perform gldmie_rango_vld(p_rango);
  else
    perform segusu_invitar_vld(p_gldmie_id);
  end if;
  v_tenia := gldper_contar(p_gldmie_id);
  if v_tenia + v_cuantos = 0 then
    raise exception 'Cargá al menos un personaje.';
  end if;
  if v_tenia + v_cuantos > c_maximo then
    raise exception 'Cada persona puede tener hasta % personajes.', c_maximo;
  end if;
  perform gldper_datos_vld(dato ->> 'nombre', dato ->> 'apellido', dato ->> 'rol') from jsonb_array_elements(p_personajes) dato;
  gldmie_id := p_gldmie_id;
  if gldmie_id is null then
    insert into gld_miembros (nombre, rango, fecha_alta)
    values (initcap(btrim(p_personajes -> 0 ->> 'nombre')), p_rango, hoy())
    returning id into gldmie_id;
    perform segaud_registrar('ALTA', gldmie_id);
  end if;
  for v_personaje in
    select dato, orden from jsonb_array_elements(p_personajes) with ordinality datos (dato, orden) order by orden
  loop
    perform gldper_sumar(gldmie_id, v_personaje.dato ->> 'nombre', v_personaje.dato ->> 'apellido',
                         v_personaje.dato ->> 'clase', v_personaje.dato ->> 'rol', v_tenia + v_personaje.orden = 1, true);
  end loop;
  select * into codigo, vence_el from segusu_invitar(gldmie_id);
end $$;

create or replace function app.gldper_agregar(p_nombre text, p_apellido text, p_clase text, p_rol text) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_maximo constant integer := 10;
  v_tenia  integer;
begin
  perform segusu_sesion_vld();
  perform gldper_datos_vld(p_nombre, p_apellido, p_rol);
  v_tenia := gldper_contar(segusu_obtener_gldmie_id());
  if v_tenia >= c_maximo then
    raise exception 'Ya tenés % personajes, que es el máximo.', c_maximo;
  end if;
  return gldper_sumar(segusu_obtener_gldmie_id(), p_nombre, p_apellido, p_clase, p_rol, v_tenia = 0, false);
end $$;

create or replace function app.gldper_corregir(p_gldper_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text)
returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldper gld_personajes := gldper_propio_vld(p_gldper_id);
begin
  perform gldper_datos_vld(p_nombre, p_apellido, p_rol);
  update gld_personajes
  set nombre = initcap(btrim(p_nombre)),
      apellido = initcap(btrim(p_apellido)),
      gldcla_id = gldcla_obtener_id(p_clase),
      rol = p_rol
  where id = p_gldper_id;
  -- El miembro lleva el nombre de su personaje principal.
  if v_gldper.es_principal = 'S' then
    update gld_miembros set nombre = initcap(btrim(p_nombre)) where id = v_gldper.gldmie_id;
  end if;
exception
  when unique_violation then
    raise exception 'Ese personaje ya está cargado.';
end $$;

-- Alguien de afuera de la guild. Si ya vino otra vez, es el mismo personaje.
drop function public.raid_sumar_externo(bigint, text, text, text);
drop function app.gldper_sumar_externo(bigint, text, text, text);
drop function app.gldper_datos_vld(text, text);

create function app.gldper_sumar_externo(p_gldeve_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text)
returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  perform gldeve_armar_vld(p_gldeve_id);
  perform gldper_datos_vld(p_nombre, p_apellido, p_rol);
  v_id := gldper_buscar_externo(p_nombre, p_apellido);
  if v_id is null then
    insert into gld_personajes (nombre, apellido, gldcla_id, rol, es_principal)
    values (initcap(btrim(p_nombre)), initcap(btrim(p_apellido)), gldcla_obtener_id(p_clase), p_rol, 'N')
    returning id into v_id;
  else
    update gld_personajes set apellido = initcap(btrim(p_apellido)) where id = v_id and apellido is null;
  end if;
  perform gldres_guardar(p_gldeve_id, v_id, 'VOY');
  return v_id;
exception
  when unique_violation then
    raise exception 'Ese personaje ya es de alguien de la guild.';
end $$;

create function public.raid_sumar_externo(p_evento bigint, p_nombre text, p_clase text, p_rol text, p_apellido text default null)
returns void
language sql volatile set search_path = '' as $$
  select app.gldper_sumar_externo(p_evento, p_nombre, p_apellido, p_clase, p_rol)
$$;

revoke all on function app.gldper_datos_vld, app.gldper_buscar_externo, app.gldper_sumar_externo, public.raid_sumar_externo
from public, anon, authenticated;
grant execute on function public.raid_sumar_externo, app.gldper_sumar_externo to authenticated;
