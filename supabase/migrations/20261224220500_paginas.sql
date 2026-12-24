-- =============================================================================
-- Forjados en Azeroth: los datos de cada página
-- =============================================================================
-- Cada página pide todo lo suyo en una sola llamada. Sin sesión activa devuelven
-- null, y la web lleva al ingreso. Sin permiso lanzan 42501.
-- Las fechas salen en UTC; la web las muestra con la hora de Argentina.
-- =============================================================================

create index gldite_nombre_i on public.gld_items (upper(nombre));
create index gldite_nombre_en_i on public.gld_items (upper(nombre_en));

create function app.pagina_permiso_vld(p_codigo text) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  if not segper_puede(p_codigo) then
    raise exception 'No tenés permiso para ver esta página.' using errcode = '42501';
  end if;
end $$;

create function app.pagina_gm_vld() returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_es_gm() then
    raise exception 'No tenés permiso para ver esta página.' using errcode = '42501';
  end if;
end $$;

-- Lo que necesita el menú: quién es y qué puede.
create function app.sesion() returns jsonb
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select jsonb_build_object(
    'usuario', propia.usuario,
    'cuenta', segusu.id,
    'miembro', gldmie.id,
    'nombre', gldmie.nombre,
    'clase', (select mio.clase from gldper_mios_v mio where mio.es_principal = 'S'),
    'gm', gldmie.rango = 'GM',
    'beta', segpar_es_beta(),
    'previa', segusu.id <> propia.id,
    'permisos', (select coalesce(jsonb_agg(segper.codigo order by segper.orden), '[]')
                 from seg_permisos segper
                 where segper.situacion = 'ACTIVO' and segper_puede(segper.codigo)))
  from seg_usuarios segusu
  join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
  join seg_usuarios propia on propia.id = (select segusu_obtener_sesion())
  where segusu.id = (select segusu_obtener_id())
$$;

-- Lo que muestran el ingreso y el registro, antes de entrar.
create function app.ingreso_info() returns jsonb
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select jsonb_build_object('beta', segpar_es_beta(), 'hay_gm', gldmie_hay_gm())
$$;

-- -------------------------------------------------------------------- Raids
create function app.gldeve_listar() returns jsonb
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
           'softres', gldeve.softres_url)
         order by gldeve.inicio, gldeve.id), '[]')
  from gldeve_abiertos_v gldeve
$$;

-- La raid abierta que se pidió o, si no está, la más próxima.
create function app.gldeve_elegir(p_gldeve_id bigint) returns bigint
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select gldeve.id
  from gld_eventos gldeve
  where gldeve.estado = 'ABIERTO'
  order by gldeve.id is distinct from p_gldeve_id, gldeve.inicio, gldeve.id
  limit 1
$$;

-- Quién va en cada lugar. Las vistas ya deciden si se puede ver el borrador.
create function app.gldgru_obtener_tablero(p_gldeve_id bigint, p_version text) returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select jsonb_build_object(
    'grupos', (
      select coalesce(jsonb_agg(gldgru_obtener_lugar(gldeve.id, grupo) order by grupo), '[]')
      from gld_eventos gldeve
      join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
      cross join generate_series(1, gldrai.lugares * gldeve.cores / 5) grupo
      where gldeve.id = p_gldeve_id),
    'gente', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gente.gldper_id,
               'nombre', gente.nombre,
               'rol', gente.rol,
               'clase', gente.clase,
               'grupo', gente.grupo,
               'posicion', gente.posicion,
               'respuesta', gente.respuesta,
               'comentario', gente.comentario,
               'soy_yo', gente.soy_yo)
             order by gente.grupo nulls last, gente.posicion, gente.rol desc, gente.clase, gente.nombre), '[]')
      from (
        select gldper_id, nombre, rol, clase, grupo, posicion, respuesta, comentario, soy_yo
        from gldgru_armado_v
        where gldeve_id = p_gldeve_id and version = p_version
        union all
        select gldper_id, nombre, rol, clase, null, null, respuesta, comentario, false
        from gldres_anotados_v
        where gldeve_id = p_gldeve_id and sin_grupo and p_version = 'BORRADOR') gente))
$$;

create function app.gldper_mios() returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', mio.id,
           'nombre', mio.nombre,
           'apellido', mio.apellido,
           'clase', mio.clase,
           'clase_codigo', mio.gldcla_codigo,
           'rol', mio.rol,
           'principal', mio.es_principal = 'S',
           'raids', mio.raids)
         order by mio.es_principal desc, mio.nombre), '[]')
  from gldper_mios_v mio
$$;

create function app.pagina_raid(p_evento bigint default null) returns jsonb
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
    'personajes', gldper_mios(),
    'opciones', case when segper_puede('GRUPOS') then (
      select jsonb_agg(jsonb_build_object('id', gldrai.id, 'nombre', gldrai.nombre, 'lugares', gldrai.lugares)
                       order by gldrai.nombre)
      from gld_raids gldrai where gldrai.situacion = 'ACTIVO') end);
end $$;

create function app.pagina_grupos(p_evento bigint default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_elegida   bigint;
  v_publicado boolean;
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('GRUPOS');
  v_elegida := gldeve_elegir(p_evento);
  select gldeve.publicado_el is not null into v_publicado from gld_eventos gldeve where gldeve.id = v_elegida;
  return jsonb_build_object(
    'raids', gldeve_listar(),
    'elegida', v_elegida,
    'tablero', case when v_elegida is not null then gldgru_obtener_tablero(v_elegida, 'BORRADOR') end,
    'cambios', case when v_publicado then (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', cambio.gldper_id,
               'nombre', cambio.nombre,
               'antes', gldgru_obtener_lugar(v_elegida, cambio.antes),
               'ahora', gldgru_obtener_lugar(v_elegida, cambio.ahora))
             order by cambio.nombre), '[]')
      from gldgru_listar_cambios(v_elegida) cambio) end,
    'faltan', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gente.gldper_id, 'nombre', gente.nombre, 'clase', gente.clase, 'respuesta', gente.respuesta,
               'comentario', gente.comentario)
             order by gente.respuesta, gente.nombre), '[]')
      from gldres_anotados_v gente
      where gente.gldeve_id = v_elegida and gente.respuesta in ('DUDA', 'NO', 'SIN')),
    'discord', exists (
      select 1 from gld_integraciones gldint where gldint.codigo = 'DISCORD' and gldint.situacion = 'ACTIVO'));
end $$;

create function app.pagina_reservas() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', reserva.id, 'nombre', reserva.nombre, 'inicio', reserva.inicio, 'icono', reserva.icono_url,
             'softres', reserva.softres_url)
           order by reserva.inicio, reserva.core), '[]')
    from gldeco_reservas_v reserva);
end $$;

-- Las últimas doce raids, para cargar asistencia y loot.
create function app.pagina_asistencia(p_evento bigint default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_elegida bigint;
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('ASISTENCIA');
  -- La que se pidió o, si no, la abierta más cercana a hoy.
  select gldeve.id into v_elegida
  from gld_eventos gldeve
  where gldeve.estado <> 'CANCELADO'
  order by gldeve.id is distinct from p_evento, gldeve.estado, abs(extract(epoch from gldeve.inicio - now()))
  limit 1;
  return jsonb_build_object(
    'elegida', v_elegida,
    'raids', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', evento.id, 'raid', evento.nombre, 'escena', evento.escena, 'icono', evento.icono_url,
               'inicio', evento.inicio, 'cerrada', evento.estado = 'CERRADO')
             order by evento.inicio desc), '[]')
      from (
        select gldeve.id, gldrai.nombre, gldrai.escena, gldrai.icono_url, gldeve.inicio, gldeve.estado
        from gld_eventos gldeve
        join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
        where gldeve.estado <> 'CANCELADO'
        order by gldeve.id is distinct from v_elegida, gldeve.inicio desc
        limit 12) evento),
    'planilla', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gente.gldper_id, 'nombre', gente.nombre, 'clase', gente.clase, 'grupo', gente.grupo,
               'se_anoto', gente.respuesta is not null, 'estado', gente.estado)
             order by case when gente.grupo is not null then 1 when gente.respuesta is not null then 2 else 3 end,
                      gente.grupo, gente.nombre), '[]')
      from gldasi_planilla_v gente where gente.gldeve_id = v_elegida),
    'loot', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldloo.id, 'jefe', gldloo.jefe, 'nombre', gldper.nombre, 'clase', gldcla.nombre,
               'item', gldite.nombre, 'item_en', coalesce(gldite.nombre_en, gldite.nombre), 'id_juego', gldite.id_juego,
               'calidad', gldite.calidad, 'icono', gldite.icono_url)
             order by gldloo.id desc), '[]')
      from gld_loots gldloo
      join gld_personajes gldper on gldper.id = gldloo.gldper_id
      join gld_clases gldcla on gldcla.id = gldper.gldcla_id
      join gld_items gldite on gldite.id = gldloo.gldite_id
      where gldloo.gldeve_id = v_elegida and gldloo.situacion = 'ACTIVO'),
    'resultados', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'core', gldeco.core,
               'nombre', case when gldeve.cores = 1 then 'Resultado' else 'Core ' || chr(64 + gldeco.core) end,
               'jefes_muertos', gldeco.jefes_muertos, 'jefes', gldrai.jefes, 'log', gldeco.log_url)
             order by gldeco.core), '[]')
      from gld_eventos_cores gldeco
      join gld_eventos gldeve on gldeve.id = gldeco.gldeve_id
      join gld_raids gldrai on gldrai.id = gldeve.gldrai_id
      where gldeco.gldeve_id = v_elegida and gldeco.situacion = 'ACTIVO'));
end $$;

-- -------------------------------------------------------------------- Banco
create function app.pagina_banco() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', item.gldite_id, 'nombre', item.nombre, 'nombre_en', item.nombre_en, 'id_juego', item.id_juego,
             'calidad', item.calidad, 'tipo', item.tipo, 'icono', item.icono_url, 'cantidad', item.cantidad)
           order by array_position(array['CONSUMIBLES', 'MATERIALES', 'EQUIPO', 'OTROS']::varchar[], item.tipo),
                    item.nombre), '[]')
    from gldbst_items_v item
    where item.cantidad > 0);
end $$;

-- p_todos: los pendientes de toda la guild, para resolver. Si no, los propios.
create function app.pagina_pedidos(p_todos boolean default false) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  if p_todos then
    perform pagina_permiso_vld('BANCO');
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(pedido) - 'gldmie_id' - 'gldite_id' - 'icono_url'
             || jsonb_build_object('icono', pedido.icono_url) order by
             case when pedido.estado = 'PENDIENTE' then 0 else 1 end,
             case when p_todos then pedido.id else -pedido.id end), '[]')
    from (
      select solicitud.*
      from gldbpe_solicitudes_v solicitud
      where case when p_todos then solicitud.estado = 'PENDIENTE'
                 else solicitud.gldmie_id = (select segusu_obtener_gldmie_id()) end
      order by case when p_todos then solicitud.id else -solicitud.id end
      limit 200) pedido);
end $$;

-- De a cuarenta, de lo último para atrás. p_antes: el último que ya se mostró.
create function app.pagina_movimientos(p_buscar text default null, p_antes bigint default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_buscar text := upper(limpio(p_buscar));
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(movimiento) - 'icono_url' || jsonb_build_object('icono', movimiento.icono_url)
                               order by movimiento.id desc), '[]')
    from (
      select registro.*
      from gldbmo_registro_v registro
      where (p_antes is null or registro.id < p_antes)
        and (v_buscar is null
             or position(v_buscar in upper(concat_ws(' ', registro.miembro, registro.item, registro.item_en))) > 0)
      order by registro.id desc
      limit 40) movimiento);
end $$;

-- Sin texto, lo que hay en el banco. Con texto, los doce que mejor coinciden: primero
-- lo que hay, después los que empiezan así y los de nombre más corto.
create function app.gldite_buscar(p_texto text default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_texto  text := limpio(left(p_texto, 100));
  v_numero integer := substring(v_texto from '^[0-9]{1,9}$')::integer;
  v_patron text;
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  v_patron := translate(upper(regexp_replace(v_texto, '([\\%_])', '\\\1', 'g')), 'ÁÉÍÓÚÜÑ', 'AEIOUUN');
  v_patron := replace(v_patron, ' ', '%') || '%';
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', item.id, 'id_juego', item.id_juego, 'nombre', item.nombre, 'nombre_en', item.nombre_en,
             'calidad', item.calidad, 'tipo', item.tipo, 'icono', item.icono_url, 'hay', item.cantidad)
           order by item.orden), '[]')
    from (
      select catalogo.*,
             row_number() over (order by
               case when v_texto is null then catalogo.tipo end,
               catalogo.cantidad > 0 desc,
               catalogo.buscar like v_patron desc,
               case when v_texto is not null then length(catalogo.nombre) end,
               catalogo.nombre) as orden
      from gldite_catalogo_v catalogo
      where (v_texto is null and catalogo.cantidad > 0)
         or catalogo.id_juego = v_numero
         or catalogo.buscar like '%' || v_patron
      order by orden
      limit case when v_texto is null then 2000 else 12 end) item);
end $$;

-- Reconoce los renglones de una lista pegada, por número o por nombre en cualquiera
-- de los dos idiomas. p_lista: [{"n", "id", "nombre", "cantidad"}].
create function app.gldite_reconocer(p_lista jsonb) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('BANCO');
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'nombre', renglon.nombre, 'cantidad', renglon.cantidad, 'id', item.id,
             'id_juego', coalesce(item.id_juego, renglon.id), 'item', item.nombre, 'item_en', item.nombre_en,
             'calidad', item.calidad, 'tipo', item.tipo, 'icono', item.icono_url, 'hay', item.cantidad)
           order by renglon.n), '[]')
    from jsonb_to_recordset(coalesce(p_lista, '[]')) renglon (n integer, id integer, nombre text, cantidad numeric)
    left join gldite_catalogo_v item on item.id = coalesce(
      (select min(gldite.id) from gld_items gldite where gldite.id_juego = renglon.id),
      (select min(gldite.id) from gld_items gldite where upper(gldite.nombre_en) = upper(renglon.nombre)),
      (select min(gldite.id) from gld_items gldite where upper(gldite.nombre) = upper(renglon.nombre))));
end $$;

create function app.gldmie_listar() returns jsonb
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', gldmie.id, 'nombre', gldmie.nombre) order by gldmie.nombre), '[]')
  from gld_miembros gldmie where gldmie.situacion = 'ACTIVO'
$$;

create function app.pagina_actualizar() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('BANCO');
  return jsonb_build_object('items', gldite_buscar(null), 'miembros', gldmie_listar());
end $$;

-- ----------------------------------------------------------------- Miembros
create function app.pagina_miembros() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', gldmie.id, 'nombre', concat_ws(' ', gldmie.nombre, gldmie.apellido), 'clase', gldmie.clase,
             'rol', gldmie.rol, 'rango', gldmie.rango, 'otros', gldmie.otros_personajes, 'asistencia', gldasi.porcentaje)
           order by array_position(array['GM', 'OFFICER', 'RAIDER', 'PRUEBA', 'SOCIAL']::varchar[], gldmie.rango),
                    gldmie.nombre), '[]')
    from gldmie_roster_v gldmie
    left join gldasi_porcentajes_v gldasi on gldasi.gldmie_id = gldmie.id
    where gldmie.situacion = 'ACTIVO');
end $$;

create function app.notas_ver(p_miembro bigint) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('NOTAS');
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', gldnot.id, 'texto', gldnot.texto, 'fecha', gldnot.fecha, 'autor', gldnot.autor)
           order by gldnot.id desc), '[]')
    from gldnot_privadas_v gldnot where gldnot.gldmie_id = p_miembro);
end $$;

create function app.pagina_altas() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('MIEMBROS');
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', gldmie.id, 'situacion', gldmie.situacion, 'nombre', concat_ws(' ', gldmie.nombre, gldmie.apellido),
             'clase', gldmie.clase, 'rol', gldmie.rol, 'rango', gldmie.rango, 'otros', gldmie.otros_personajes,
             'alta', gldmie.fecha_alta, 'baja', gldmie.fecha_baja, 'motivo', gldmie.motivo_baja,
             'mensaje', gldmie.mensaje_ingreso, 'discord', gldmie.discord, 'ya_entro', gldmie.ya_entro)
           order by gldmie.nombre), '[]')
    from gldmie_roster_v gldmie);
end $$;

create function app.pagina_historial(p_miembro bigint default null) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie_id bigint;
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  v_gldmie_id := coalesce(p_miembro, segusu_obtener_gldmie_id());
  return jsonb_build_object(
    'miembro', v_gldmie_id,
    'miembros', gldmie_listar(),
    'asistencia', (
      select jsonb_build_object('raids', gldasi.raids, 'asistidas', gldasi.asistidas, 'porcentaje', gldasi.porcentaje)
      from gldasi_porcentajes_v gldasi where gldasi.gldmie_id = v_gldmie_id),
    'loot', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldloo.id, 'item', gldloo.item, 'item_en', gldloo.item_en, 'id_juego', gldloo.id_juego,
               'calidad', gldloo.calidad, 'icono', gldloo.icono_url, 'nombre', gldloo.personaje, 'clase', gldloo.clase,
               'raid', gldloo.raid, 'jefe', gldloo.jefe, 'inicio', gldloo.inicio)
             order by gldloo.inicio desc, gldloo.id desc), '[]')
      from gldloo_ganado_v gldloo where gldloo.gldmie_id = v_gldmie_id),
    'raids', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', gldasi.gldeve_id, 'raid', gldasi.raid, 'icono', gldasi.icono_url, 'inicio', gldasi.inicio,
               'estado', gldasi.estado, 'nombre', gldasi.personaje, 'clase', gldasi.clase,
               'jefes_muertos', gldasi.jefes_muertos, 'jefes', gldasi.jefes, 'log', gldasi.log_url)
             order by gldasi.inicio desc), '[]')
      from gldasi_historial_v gldasi where gldasi.gldmie_id = v_gldmie_id));
end $$;

create function app.pagina_guias() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', gldgui.id, 'seccion', gldgui.seccion, 'nombre', gldgui.nombre, 'url', gldgui.url,
             'duracion', gldgui.duracion, 'icono', gldgui.icono_url)
           order by gldgui.orden), '[]')
    from gld_guias gldgui where gldgui.situacion = 'ACTIVO');
end $$;

-- ------------------------------------------------------------------ Cuentas
create function app.pagina_cuenta() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  return jsonb_build_object('personajes', gldper_mios());
end $$;

create function app.pagina_cuentas() returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    return null;
  end if;
  perform pagina_permiso_vld('CUENTAS');
  return jsonb_build_object(
    'beta', segpar_es_beta(),
    'cuentas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'miembro', cuenta.gldmie_id, 'cuenta', cuenta.segusu_id, 'nombre', cuenta.nombre, 'clase', cuenta.clase,
               'rango', cuenta.rango, 'rango_previo', cuenta.rango_previo, 'usuario', cuenta.usuario,
               'estado', cuenta.estado, 'codigo_hasta', cuenta.codigo_hasta, 'ultimo_ingreso', cuenta.ultimo_ingreso,
               'permisos', cuenta.permisos, 'soy_yo', coalesce(cuenta.segusu_id = (select segusu_obtener_id()), false))
             order by array_position(array['GM', 'OFFICER']::varchar[], cuenta.rango) nulls last, cuenta.nombre), '[]')
      from segusu_cuentas_v cuenta),
    'permisos', case when segusu_es_gm() then (
      select coalesce(jsonb_agg(jsonb_build_object(
               'cuenta', permiso.segusu_id, 'codigo', permiso.codigo, 'nombre', permiso.nombre,
               'descripcion', permiso.descripcion, 'tiene', permiso.tiene)
             order by permiso.segusu_id, permiso.orden), '[]')
      from segpus_permisos_v permiso) end,
    'discord', case when segusu_es_gm() then (
      select coalesce(gldint.date_modified, gldint.date_created)
      from gld_integraciones gldint where gldint.codigo = 'DISCORD' and gldint.situacion = 'ACTIVO') end);
end $$;
