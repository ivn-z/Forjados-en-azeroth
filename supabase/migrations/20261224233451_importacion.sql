-- =============================================================================
-- Forjados en Azeroth: catálogo de ítems y datos de la app anterior
-- =============================================================================
-- Nada de esto se puede llamar desde la web: se corre desde el editor SQL de Supabase.
-- Está explicado en docs/DEPLOYMENT.md y docs/MIGRACION_DATOS.md.
-- =============================================================================

-- ------------------------------------------------------------------ Catálogo
-- Carga o actualiza los ítems del juego. El formato es el de public/datos/items.json:
--   {"iconos": [nombre, ...],
--    "items": [[número, español, inglés, calidad 0 a 5, tipo 0 a 3, posición del ícono], ...]}
-- Se puede repetir: los que ya están se actualizan solo si cambió algo.
create function app.gldite_cargar(p_datos jsonb) returns integer
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_cuantos integer;
begin
  insert into gld_items (id_juego, nombre, nombre_en, calidad, tipo, icono_url)
  select (item ->> 0)::integer,
         item ->> 1,
         coalesce(item ->> 2, item ->> 1),
         (array['POBRE', 'COMUN', 'POCO_COMUN', 'RARO', 'EPICO', 'LEGENDARIO'])[(item ->> 3)::integer + 1],
         (array['CONSUMIBLES', 'MATERIALES', 'EQUIPO', 'OTROS'])[(item ->> 4)::integer + 1],
         'https://wow.zamimg.com/images/wow/icons/large/' || nullif(p_datos -> 'iconos' ->> ((item ->> 5)::integer - 1), '')
           || '.jpg'
  from jsonb_array_elements(p_datos -> 'items') item
  on conflict (id_juego) do update
  set nombre = excluded.nombre, nombre_en = excluded.nombre_en, calidad = excluded.calidad, tipo = excluded.tipo,
      icono_url = excluded.icono_url
  where (gld_items.nombre, gld_items.nombre_en, gld_items.calidad, gld_items.tipo, gld_items.icono_url)
        is distinct from (excluded.nombre, excluded.nombre_en, excluded.calidad, excluded.tipo, excluded.icono_url);
  get diagnostics v_cuantos = row_count;
  return v_cuantos;
end $$;

-- Lo mismo, trayendo el archivo desde la web ya publicada:
--   select app.catalogo_cargar('https://TU-SITIO.vercel.app/datos/items.json');
create function app.catalogo_cargar(p_url text) returns integer
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_respuesta http_response;
begin
  perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '60000');
  select * into v_respuesta from http(('GET', p_url, null, null, null)::http_request);
  if v_respuesta.status <> 200 then
    raise exception 'La dirección respondió con el código %.', v_respuesta.status;
  end if;
  return gldite_cargar(v_respuesta.content::jsonb);
end $$;

-- ------------------------------------------------------ Datos de la app anterior
create function app.migrado(p_tabla text, p_id text) returns bigint
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select id_nuevo from migracion_ids where tabla = p_tabla and id_anterior = p_id::bigint
$$;

create function app.migrar_anotar(p_tabla text, p_id text, p_nuevo bigint) returns void
language sql set search_path = app, public, extensions, pg_temp as $$
  insert into migracion_ids (tabla, id_anterior, id_nuevo) values (p_tabla, p_id::bigint, p_nuevo)
$$;

-- El ítem de una fila exportada: por su número o por su nombre. Si no está, lo crea.
create function app.migrar_item(p_fila jsonb) returns bigint
language sql set search_path = app, public, extensions, pg_temp as $$
  select gldite_obtener_id(p_fila ->> 'ITEM', (p_fila ->> 'ID_JUEGO')::integer, p_fila ->> 'TIPO_ITEM',
                           p_fila ->> 'CALIDAD', substring(p_fila ->> 'ICONO_URL' from '([a-z0-9_-]+)\.jpg$'),
                           p_fila ->> 'ITEM_EN')
$$;

-- Importa lo que devuelve la consulta de docs/MIGRACION_DATOS.md. Se puede repetir las
-- veces que haga falta: lo que ya se trajo no se duplica ni se pisa, y quien ya se
-- registró acá con el mismo personaje es la misma persona.
--   Las contraseñas no viajan. Cada uno queda como invitado: el GM le genera un código
--   desde Cuentas y permisos, y con eso elige una nueva.
--   p_zona: en qué huso guardaba las fechas el servidor anterior.
create function app.importar(p_datos jsonb, p_zona text default 'UTC') returns jsonb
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
         and upper(gldper.apellido) is not distinct from upper(suyo."APELLIDO") and gldper.situacion <> 'ANULADO'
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
    where upper(gldper.nombre) = upper(f ->> 'NOMBRE') and upper(gldper.apellido) is not distinct from upper(f ->> 'APELLIDO')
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

revoke all on all functions in schema app from public;
