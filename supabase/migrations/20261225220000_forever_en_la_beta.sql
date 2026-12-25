-- =============================================================================
-- Forjados en Azeroth: en la beta, a quien no pone apellido le queda Forever
-- =============================================================================
-- Mientras la beta está abierta el apellido se puede dejar vacío: la app le pone Forever
-- y anota que es provisorio. Los que ya estaban sin apellido quedan igual. Al terminar la
-- beta vuelve a ser obligatorio, y a quien lo tenga provisorio se lo pide su tablón.
-- El provisorio se muestra como cualquiera, pero para reconocer a alguien en softres.it es
-- como si no tuviera: alcanza con su nombre.
-- =============================================================================

alter table public.gld_personajes
  add column apellido_provisorio varchar(1) not null default 'N',
  add constraint gldper_apellido_provisorio_ck check (apellido_provisorio in ('S', 'N'));
comment on column public.gld_personajes.apellido_provisorio is 'S: no puso apellido y en la beta la app le puso Forever.';

-- El apellido que puso alguien, o nada. Un guion o un punto no son un apellido, y el
-- provisorio no lo puso nadie.
create function app.gldper_apellido_propio(p_apellido text, p_provisorio text default 'N') returns text
language sql immutable set search_path = app, public, extensions, pg_temp as $$
  select case when p_provisorio = 'N' and p_apellido ~ '[[:alpha:]]{2}' then initcap(btrim(p_apellido)) end
$$;

create function app.gldper_poner_apellido() returns trigger
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  new.apellido_provisorio := 'N';
  if gldper_apellido_propio(new.apellido) is null then
    new.apellido := null;
    if segpar_es_beta() then
      new.apellido := 'Forever';
      new.apellido_provisorio := 'S';
    end if;
  end if;
  return new;
end $$;
create trigger poner_apellido before insert or update of apellido on public.gld_personajes
for each row execute function app.gldper_poner_apellido();

-- Los que ya estaban sin apellido.
update public.gld_personajes set apellido = null where apellido is null and situacion <> 'ANULADO';

create or replace function app.gldper_datos_vld(p_nombre text, p_apellido text, p_rol text) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  if limpio(p_nombre) is null then
    raise exception 'Falta el nombre del personaje.';
  end if;
  if gldper_apellido_propio(p_apellido) is null and not segpar_es_beta() then
    raise exception 'Falta el apellido del personaje.';
  end if;
  if p_rol is null or p_rol not in ('TANQUE', 'HEALER', 'DPS') then
    raise exception 'Elegí un rol de la lista.';
  end if;
end $$;

-- Alguien de afuera que ya vino a una raid. Si a él o a quien se busca le falta el apellido,
-- alcanza con el nombre, salvo que haya varios que se llamen igual: ahí no se adivina.
create or replace function app.gldper_buscar_externo(p_nombre text, p_apellido text) returns bigint
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select coalesce(max(gldper.id) filter (where apellido.suyo is not distinct from apellido.buscado),
                  case when count(*) = 1 then max(gldper.id) end)
  from gld_personajes gldper
  cross join lateral (
    select upper(gldper_apellido_propio(gldper.apellido, gldper.apellido_provisorio)) as suyo,
           upper(gldper_apellido_propio(p_apellido)) as buscado) apellido
  where gldper.gldmie_id is null
    and gldper.situacion = 'ACTIVO'
    and upper(gldper.nombre) = upper(btrim(p_nombre))
    and (apellido.suyo is null or apellido.buscado is null or apellido.suyo = apellido.buscado)
$$;

create or replace function app.gldper_sumar(
  p_gldmie_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text, p_es_principal boolean, p_externo boolean)
returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_nombre    text   := initcap(btrim(p_nombre));
  v_apellido  text   := gldper_apellido_propio(p_apellido);
  v_gldcla_id bigint := gldcla_obtener_id(p_clase);
  v_principal text   := case when p_es_principal then 'S' else 'N' end;
  v_id        bigint := case when p_externo then gldper_buscar_externo(p_nombre, p_apellido) end;
begin
  if v_id is null then
    insert into gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal)
    values (p_gldmie_id, v_gldcla_id, v_nombre, v_apellido, p_rol, v_principal)
    returning id into v_id;
  else
    update gld_personajes gldper
    set gldmie_id = p_gldmie_id, gldcla_id = v_gldcla_id, rol = p_rol, es_principal = v_principal,
        apellido = coalesce(v_apellido, gldper_apellido_propio(gldper.apellido, gldper.apellido_provisorio))
    where gldper.id = v_id;
  end if;
  return v_id;
exception
  when unique_violation then
    raise exception '% ya está cargado.', v_nombre || ' ' || coalesce(v_apellido, 'Forever');
end $$;

create or replace function app.gldper_sumar_externo(p_gldeve_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text)
returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_apellido text := gldper_apellido_propio(p_apellido);
  v_id       bigint;
begin
  perform gldeve_armar_vld(p_gldeve_id);
  perform gldper_datos_vld(p_nombre, p_apellido, p_rol);
  v_id := gldper_buscar_externo(p_nombre, p_apellido);
  if v_id is null then
    insert into gld_personajes (nombre, apellido, gldcla_id, rol, es_principal)
    values (initcap(btrim(p_nombre)), v_apellido, gldcla_obtener_id(p_clase), p_rol, 'N')
    returning id into v_id;
  elsif v_apellido is not null then
    update gld_personajes set apellido = v_apellido where id = v_id and (apellido is null or apellido_provisorio = 'S');
  end if;
  perform gldres_guardar(p_gldeve_id, v_id, 'VOY');
  return v_id;
exception
  when unique_violation then
    raise exception 'Ese personaje ya es de alguien de la guild.';
end $$;

create or replace function app.gldrsv_reconocer(p_reservas jsonb) returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  with reserva as (
    select una.orden,
           btrim(left(una.datos ->> 'name', 60)) as nombre,
           gldper_clave(left(una.datos ->> 'name', 60)) as clave,
           case when jsonb_typeof(una.datos -> 'items') = 'array' and una.datos ->> 'hidden' is distinct from 'true'
                then una.datos -> 'items' end as items
    from jsonb_array_elements(p_reservas) with ordinality una (datos, orden)
    where una.orden <= 200
  ), lista as (
    select reserva.clave,
           split_part(reserva.clave, ' ', 1) as primero,
           count(*) over (partition by split_part(reserva.clave, ' ', 1)) as tocayos,
           min(reserva.nombre) as nombre,
           coalesce(jsonb_agg((pedido.item #>> '{}')::integer order by reserva.orden, pedido.lugar)
                    filter (where pedido.lugar <= 20), '[]') as items
    from reserva
    left join lateral jsonb_array_elements(reserva.items) with ordinality pedido (item, lugar) on true
    where reserva.clave <> ''
    group by reserva.clave
  ), suyo as (
    select gldper.id,
           como.clave,
           gldper_clave(concat_ws(' ', gldper.nombre, gldper.apellido)) as mostrada,
           split_part(como.clave, ' ', 1) as primero,
           count(*) over (partition by split_part(como.clave, ' ', 1)) as tocayos
    from gld_personajes gldper
    cross join lateral (
      select gldper_clave(concat_ws(' ', gldper.nombre,
                                    gldper_apellido_propio(gldper.apellido, gldper.apellido_provisorio))) as clave) como
    where gldper.situacion = 'ACTIVO'
  )
  select coalesce(jsonb_agg(jsonb_build_object('nombre', lista.nombre, 'gldper_id', quien.id, 'items', lista.items)
                            order by lista.clave), '[]')
  from lista
  left join lateral (
    select suyo.id
    from suyo
    where lista.clave in (suyo.clave, suyo.mostrada)
       or (suyo.primero = lista.primero and suyo.tocayos = 1 and lista.tocayos = 1
           and (suyo.clave = suyo.primero or lista.clave = lista.primero))
    order by lista.clave in (suyo.clave, suyo.mostrada) desc, suyo.id
    limit 1) quien on true
$$;

create or replace view app.gldper_mios_v as
select gldper.id,
       gldper.nombre,
       gldper.apellido,
       gldper.rol,
       gldper.es_principal,
       gldcla.codigo as gldcla_codigo,
       gldcla.nombre as clase,
       (select count(*)
        from public.gld_asistencias gldasi
        join public.gld_eventos gldeve on gldeve.id = gldasi.gldeve_id and gldeve.estado = 'CERRADO'
        where gldasi.gldper_id = gldper.id
          and gldasi.situacion = 'ACTIVO'
          and gldasi.estado <> 'AUSENTE') as raids,
       gldper.apellido_provisorio
from public.gld_personajes gldper
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
where gldper.situacion = 'ACTIVO'
  and gldper.gldmie_id = (select app.segusu_obtener_gldmie_id());

create or replace function app.gldper_mios() returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', mio.id,
           'nombre', mio.nombre,
           'apellido', mio.apellido,
           'apellido_provisorio', mio.apellido_provisorio = 'S',
           'falta_apellido', mio.apellido is null or (mio.apellido_provisorio = 'S' and not segpar_es_beta()),
           'clase', mio.clase,
           'clase_codigo', mio.gldcla_codigo,
           'rol', mio.rol,
           'principal', mio.es_principal = 'S',
           'raids', mio.raids)
         order by mio.es_principal desc, mio.nombre), '[]')
  from gldper_mios_v mio
$$;

-- Quien se registró acá sin apellido sigue siendo el mismo que en la app anterior.
create or replace function app.importar(p_datos jsonb, p_zona text default 'UTC') returns jsonb
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  c_zona_guild constant text := 'America/Argentina/Buenos_Aires';
  v_antes   jsonb;
  f         jsonb;
  v_id      bigint;
  v_gldmie  bigint;
  v_gldper  bigint;
  v_gldeve  bigint;
begin
  select coalesce(jsonb_object_agg(tabla, cuantos), '{}') into v_antes
  from (select tabla, count(*) as cuantos from migracion_ids group by tabla) contados;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'miembros', '[]')) loop
    continue when f ->> 'SITUACION' = 'ANULADO' or migrado('gld_miembros', f ->> 'ID') is not null;
    select max(gldper.gldmie_id) into v_id
    from jsonb_to_recordset(p_datos -> 'personajes') suyo ("GLDMIE_ID" text, "NOMBRE" text, "APELLIDO" text, "SITUACION" text)
    join gld_personajes gldper on upper(gldper.nombre) = upper(suyo."NOMBRE")
         and upper(gldper_apellido_propio(gldper.apellido, gldper.apellido_provisorio))
             is not distinct from upper(gldper_apellido_propio(suyo."APELLIDO"))
         and gldper.situacion <> 'ANULADO'
    where suyo."GLDMIE_ID" = f ->> 'ID' and suyo."SITUACION" <> 'ANULADO';
    if v_id is null then
      insert into gld_miembros (nombre, rango, rango_previo, discord, mensaje_ingreso, fecha_alta, fecha_baja, motivo_baja,
                                situacion, date_created, created_by)
      values (f ->> 'NOMBRE', f ->> 'RANGO', f ->> 'RANGO_PREVIO', f ->> 'DISCORD', f ->> 'MENSAJE_INGRESO',
              (f ->> 'FECHA_ALTA')::timestamp::date, (f ->> 'FECHA_BAJA')::timestamp::date, f ->> 'MOTIVO_BAJA',
              f ->> 'SITUACION', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona, f ->> 'CREATED_BY')
      returning id into v_id;
    end if;
    perform migrar_anotar('gld_miembros', f ->> 'ID', v_id);
  end loop;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'personajes', '[]')) loop
    v_gldmie := migrado('gld_miembros', f ->> 'GLDMIE_ID');
    continue when f ->> 'SITUACION' = 'ANULADO' or migrado('gld_personajes', f ->> 'ID') is not null
               or (f ->> 'GLDMIE_ID' is not null and v_gldmie is null);
    select gldper.id into v_id
    from gld_personajes gldper
    where upper(gldper.nombre) = upper(f ->> 'NOMBRE')
      and upper(gldper_apellido_propio(gldper.apellido, gldper.apellido_provisorio))
          is not distinct from upper(gldper_apellido_propio(f ->> 'APELLIDO'))
      and gldper.situacion <> 'ANULADO';
    if v_id is null then
      insert into gld_personajes (gldmie_id, gldcla_id, nombre, apellido, especializacion, rol, es_principal, situacion,
                                  date_created, created_by)
      values (v_gldmie, gldcla_obtener_id(f ->> 'CLASE'), f ->> 'NOMBRE', f ->> 'APELLIDO', f ->> 'ESPECIALIZACION',
              f ->> 'ROL',
              case when f ->> 'ES_PRINCIPAL' = 'S' and not exists (
                     select 1 from gld_personajes suyo
                     where suyo.gldmie_id = v_gldmie and suyo.es_principal = 'S' and suyo.situacion <> 'ANULADO')
                   then 'S' else 'N' end,
              f ->> 'SITUACION', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona, f ->> 'CREATED_BY')
      returning id into v_id;
    end if;
    perform migrar_anotar('gld_personajes', f ->> 'ID', v_id);
  end loop;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'usuarios', '[]')) loop
    v_gldmie := migrado('gld_miembros', f ->> 'GLDMIE_ID');
    continue when f ->> 'SITUACION' = 'ANULADO' or v_gldmie is null or migrado('seg_usuarios', f ->> 'ID') is not null;
    select segusu.id into v_id from seg_usuarios segusu where segusu.gldmie_id = v_gldmie and segusu.situacion <> 'ANULADO';
    if v_id is null then
      insert into seg_usuarios (gldmie_id, usuario, situacion, ultimo_ingreso, date_created, created_by)
      values (v_gldmie,
              case when exists (select 1 from seg_usuarios otro
                                where otro.usuario = f ->> 'USUARIO' and otro.situacion <> 'ANULADO')
                   then segusu_proponer(f ->> 'USUARIO') else f ->> 'USUARIO' end,
              f ->> 'SITUACION', (f ->> 'ULTIMO_INGRESO')::timestamp at time zone p_zona,
              (f ->> 'DATE_CREATED')::timestamp at time zone p_zona, f ->> 'CREATED_BY')
      returning id into v_id;
    end if;
    perform migrar_anotar('seg_usuarios', f ->> 'ID', v_id);
  end loop;

  insert into seg_permisos_usuarios (segusu_id, segper_id, situacion)
  select migrado('seg_usuarios', fila ->> 'SEGUSU_ID'), segper_obtener_id(fila ->> 'PERMISO'), fila ->> 'SITUACION'
  from jsonb_array_elements(coalesce(p_datos -> 'permisos', '[]')) fila
  where migrado('seg_usuarios', fila ->> 'SEGUSU_ID') is not null
  on conflict (segusu_id, segper_id) do nothing;

  -- El inicio de una raid no es una marca del servidor: es la hora argentina que
  -- escribió el officer.
  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'eventos', '[]')) loop
    continue when migrado('gld_eventos', f ->> 'ID') is not null;
    insert into gld_eventos (gldrai_id, inicio, cores, estado, publicado_el, enviado_el, situacion, date_created, created_by)
    select gldrai.id, (f ->> 'INICIO')::timestamp at time zone c_zona_guild, (f ->> 'CORES')::integer, f ->> 'ESTADO',
           (f ->> 'PUBLICADO_EL')::timestamp at time zone p_zona, (f ->> 'ENVIADO_EL')::timestamp at time zone p_zona,
           f ->> 'SITUACION', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona, f ->> 'CREATED_BY'
    from gld_raids gldrai where gldrai.nombre = f ->> 'RAID'
    returning id into v_id;
    if v_id is null then
      raise exception 'Falta la raid % en gld_raids.', f ->> 'RAID';
    end if;
    perform migrar_anotar('gld_eventos', f ->> 'ID', v_id);
  end loop;

  insert into gld_eventos_cores (gldeve_id, core, softres_url, jefes_muertos, log_url, situacion)
  select migrado('gld_eventos', fila ->> 'GLDEVE_ID'), (fila ->> 'CORE')::integer, fila ->> 'SOFTRES_URL',
         (fila ->> 'JEFES_MUERTOS')::integer, fila ->> 'LOG_URL', fila ->> 'SITUACION'
  from jsonb_array_elements(coalesce(p_datos -> 'cores', '[]')) fila
  where migrado('gld_eventos', fila ->> 'GLDEVE_ID') is not null
  on conflict (gldeve_id, core) do nothing;

  insert into gld_respuestas (gldeve_id, gldper_id, respuesta, comentario, situacion, date_created, created_by)
  select migrado('gld_eventos', fila ->> 'GLDEVE_ID'), migrado('gld_personajes', fila ->> 'GLDPER_ID'), fila ->> 'RESPUESTA',
         fila ->> 'COMENTARIO', fila ->> 'SITUACION', (fila ->> 'DATE_CREATED')::timestamp at time zone p_zona,
         fila ->> 'CREATED_BY'
  from jsonb_array_elements(coalesce(p_datos -> 'respuestas', '[]')) fila
  where migrado('gld_eventos', fila ->> 'GLDEVE_ID') is not null
    and migrado('gld_personajes', fila ->> 'GLDPER_ID') is not null
  on conflict (gldeve_id, gldper_id) do nothing;

  -- De los grupos, cómo están hoy: los lugares anteriores no hacen falta.
  insert into gld_grupos (gldeve_id, gldper_id, version, grupo, posicion, date_created, created_by)
  select migrado('gld_eventos', fila ->> 'GLDEVE_ID'), migrado('gld_personajes', fila ->> 'GLDPER_ID'), fila ->> 'VERSION',
         (fila ->> 'GRUPO')::integer, (fila ->> 'POSICION')::integer,
         (fila ->> 'DATE_CREATED')::timestamp at time zone p_zona, fila ->> 'CREATED_BY'
  from jsonb_array_elements(coalesce(p_datos -> 'grupos', '[]')) fila
  where fila ->> 'SITUACION' = 'ACTIVO'
    and migrado('gld_eventos', fila ->> 'GLDEVE_ID') is not null
    and migrado('gld_personajes', fila ->> 'GLDPER_ID') is not null
  on conflict do nothing;

  insert into gld_asistencias (gldeve_id, gldper_id, estado, core, situacion, date_created, created_by)
  select migrado('gld_eventos', fila ->> 'GLDEVE_ID'), migrado('gld_personajes', fila ->> 'GLDPER_ID'), fila ->> 'ESTADO',
         (fila ->> 'CORE')::integer, fila ->> 'SITUACION', (fila ->> 'DATE_CREATED')::timestamp at time zone p_zona,
         fila ->> 'CREATED_BY'
  from jsonb_array_elements(coalesce(p_datos -> 'asistencias', '[]')) fila
  where migrado('gld_eventos', fila ->> 'GLDEVE_ID') is not null
    and migrado('gld_personajes', fila ->> 'GLDPER_ID') is not null
  on conflict (gldeve_id, gldper_id) do nothing;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'loots', '[]')) loop
    v_gldeve := migrado('gld_eventos', f ->> 'GLDEVE_ID');
    v_gldper := migrado('gld_personajes', f ->> 'GLDPER_ID');
    continue when f ->> 'SITUACION' = 'ANULADO' or v_gldeve is null or v_gldper is null
               or migrado('gld_loots', f ->> 'ID') is not null;
    insert into gld_loots (gldeve_id, gldper_id, gldite_id, jefe, date_created, created_by)
    values (v_gldeve, v_gldper, migrar_item(f), f ->> 'JEFE', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona,
            f ->> 'CREATED_BY')
    returning id into v_id;
    perform migrar_anotar('gld_loots', f ->> 'ID', v_id);
  end loop;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'pedidos', '[]')) loop
    v_gldmie := migrado('gld_miembros', f ->> 'GLDMIE_ID');
    continue when v_gldmie is null or migrado('gld_banco_pedidos', f ->> 'ID') is not null;
    insert into gld_banco_pedidos (gldmie_id, gldite_id, segusu_id, cantidad, estado, entregado, motivo, resuelto_el,
                                   situacion, date_created, created_by)
    values (v_gldmie, migrar_item(f), migrado('seg_usuarios', f ->> 'SEGUSU_ID'), (f ->> 'CANTIDAD')::integer,
            f ->> 'ESTADO', (f ->> 'ENTREGADO')::integer, f ->> 'MOTIVO',
            (f ->> 'RESUELTO_EL')::timestamp at time zone p_zona, f ->> 'SITUACION',
            (f ->> 'DATE_CREATED')::timestamp at time zone p_zona, f ->> 'CREATED_BY')
    returning id into v_id;
    perform migrar_anotar('gld_banco_pedidos', f ->> 'ID', v_id);
  end loop;

  -- El stock de un ítem se trae solo si acá todavía no tiene: lo que ya se contó en la
  -- app nueva manda. Los movimientos vienen con él, para que las cuentas cierren.
  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'stocks', '[]')) loop
    v_id := migrar_item(f);
    continue when f ->> 'SITUACION' = 'ANULADO' or migrado('gld_banco_stocks', f ->> 'ID') is not null
               or exists (select 1 from gld_banco_stocks gldbst where gldbst.gldite_id = v_id);
    insert into gld_banco_stocks (gldite_id, cantidad, date_created, created_by)
    values (v_id, (f ->> 'CANTIDAD')::integer, (f ->> 'DATE_CREATED')::timestamp at time zone p_zona, f ->> 'CREATED_BY')
    returning id into v_id;
    perform migrar_anotar('gld_banco_stocks', f ->> 'ID', v_id);
  end loop;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'movimientos', '[]')) order by (value ->> 'ID')::bigint loop
    v_gldmie := migrado('gld_miembros', f ->> 'GLDMIE_ID');
    v_id := migrar_item(f);
    continue when v_gldmie is null or migrado('gld_banco_movimientos', f ->> 'ID') is not null
               or not exists (select 1 from gld_banco_stocks gldbst
                              join migracion_ids traido on traido.tabla = 'gld_banco_stocks' and traido.id_nuevo = gldbst.id
                              where gldbst.gldite_id = v_id);
    insert into gld_banco_movimientos (gldmie_id, gldite_id, gldbpe_id, tipo, cantidad, quedan, situacion, date_created,
                                       created_by)
    values (v_gldmie, v_id, migrado('gld_banco_pedidos', f ->> 'GLDBPE_ID'), f ->> 'TIPO', (f ->> 'CANTIDAD')::integer,
            (f ->> 'QUEDAN')::integer, f ->> 'SITUACION', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona,
            f ->> 'CREATED_BY')
    returning id into v_id;
    perform migrar_anotar('gld_banco_movimientos', f ->> 'ID', v_id);
  end loop;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'notas', '[]')) loop
    v_gldmie := migrado('gld_miembros', f ->> 'GLDMIE_ID');
    continue when v_gldmie is null or migrado('gld_notas', f ->> 'ID') is not null;
    insert into gld_notas (gldmie_id, texto, situacion, date_created, created_by)
    values (v_gldmie, f ->> 'TEXTO', f ->> 'SITUACION', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona,
            f ->> 'CREATED_BY')
    returning id into v_id;
    perform migrar_anotar('gld_notas', f ->> 'ID', v_id);
  end loop;

  for f in select * from jsonb_array_elements(coalesce(p_datos -> 'auditorias', '[]')) order by (value ->> 'ID')::bigint loop
    v_gldmie := migrado('gld_miembros', f ->> 'GLDMIE_ID');
    continue when migrado('seg_auditorias', f ->> 'ID') is not null or (f ->> 'GLDMIE_ID' is not null and v_gldmie is null);
    insert into seg_auditorias (gldmie_id, accion, detalle, date_created, created_by)
    values (v_gldmie, f ->> 'ACCION', f ->> 'DETALLE', (f ->> 'DATE_CREATED')::timestamp at time zone p_zona,
            f ->> 'CREATED_BY')
    returning id into v_id;
    perform migrar_anotar('seg_auditorias', f ->> 'ID', v_id);
  end loop;

  -- Cuántas filas de cada tabla se trajeron en esta corrida y en total.
  return (
    select coalesce(jsonb_object_agg(tabla, jsonb_build_object(
             'nuevas', cuantos - coalesce((v_antes ->> tabla)::integer, 0), 'total', cuantos)), '{}')
    from (select tabla, count(*)::integer as cuantos from migracion_ids group by tabla) contados);
end $$;

revoke all on function app.gldper_apellido_propio, app.gldper_poner_apellido from public, anon, authenticated;
