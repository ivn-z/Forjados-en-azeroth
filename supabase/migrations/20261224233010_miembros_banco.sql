-- =============================================================================
-- Forjados en Azeroth: miembros, personajes, banco y Discord
-- =============================================================================

-- --------------------------------------------------------------------- Altas
-- Lo que puede hacer un officer con los rangos. Los demás los da solo el GM.
create function app.gldmie_rango_vld(p_rango text) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('MIEMBROS');
  if p_rango is null or p_rango not in ('RAIDER', 'PRUEBA', 'SOCIAL') then
    raise exception 'Los rangos de officer y GM los da solo el GM.';
  end if;
end $$;

create function app.gldmie_bloquear(p_id bigint) returns gld_miembros
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie gld_miembros;
begin
  select * into v_gldmie from gld_miembros where id = p_id for update;
  if not found then
    raise exception 'Esa persona no existe.';
  end if;
  return v_gldmie;
end $$;

create function app.gldper_contar(p_gldmie_id bigint) returns integer
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select count(*)::integer from gld_personajes gldper where gldper.gldmie_id = p_gldmie_id and gldper.situacion = 'ACTIVO'
$$;

create function app.gldmie_aceptar_ingreso(p_gldmie_id bigint, p_rango text default 'PRUEBA') returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldmie_rango_vld(p_rango);
  update gld_miembros set situacion = 'ACTIVO', rango = p_rango, fecha_alta = hoy()
  where id = p_gldmie_id and situacion = 'NUEVO';
  if not found then
    raise exception 'Ese pedido ya se resolvió.';
  end if;
  perform segaud_registrar('ALTA', p_gldmie_id);
end $$;

-- Anula todo lo de esa persona. El nombre y el usuario vuelven a quedar libres, y de
-- la contraseña no queda ni el hash: guardarlo no sirve para auditar.
create function app.gldmie_rechazar_ingreso(p_gldmie_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie gld_miembros;
begin
  perform segper_permiso_vld('MIEMBROS');
  v_gldmie := gldmie_bloquear(p_gldmie_id);
  if v_gldmie.situacion <> 'NUEVO' then
    raise exception 'Ese pedido ya se resolvió.';
  end if;
  delete from auth.users
  where id in (select segusu.auth_id from seg_usuarios segusu where segusu.gldmie_id = p_gldmie_id);
  update seg_codigos set situacion = 'ANULADO'
  where segusu_id in (select segusu.id from seg_usuarios segusu where segusu.gldmie_id = p_gldmie_id);
  update seg_usuarios set situacion = 'ANULADO' where gldmie_id = p_gldmie_id;
  update gld_personajes set situacion = 'ANULADO' where gldmie_id = p_gldmie_id;
  update gld_miembros set situacion = 'ANULADO' where id = p_gldmie_id;
  perform segaud_registrar('INGRESO_RECHAZADO', p_gldmie_id, v_gldmie.nombre);
end $$;

-- Le suma un personaje a un miembro. Si había venido a una raid como externo, ya
-- estaba cargado sin dueño: pasa a ser suyo, con lo que jugó.
create function app.gldper_sumar(
  p_gldmie_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text, p_es_principal boolean, p_externo boolean)
returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_nombre    text   := initcap(btrim(p_nombre));
  v_apellido  text   := initcap(limpio(p_apellido));
  v_gldcla_id bigint := gldcla_obtener_id(p_clase);
  v_principal text   := case when p_es_principal then 'S' else 'N' end;
  v_id        bigint;
begin
  update gld_personajes
  set gldmie_id = p_gldmie_id, gldcla_id = v_gldcla_id, rol = p_rol, es_principal = v_principal
  where p_externo
    and gldmie_id is null
    and situacion = 'ACTIVO'
    and upper(nombre) = upper(v_nombre)
    and upper(apellido) is not distinct from upper(v_apellido)
  returning id into v_id;
  if v_id is null then
    insert into gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal)
    values (p_gldmie_id, v_gldcla_id, v_nombre, v_apellido, p_rol, v_principal)
    returning id into v_id;
  end if;
  return v_id;
exception
  when unique_violation then
    raise exception '% ya está cargado. Si es otro que se llama igual, agregale el apellido.', v_nombre;
end $$;

-- Invita a alguien nuevo, con sus personajes, o le suma personajes a quien ya estaba
-- cargado y todavía no entró. p_personajes: [{"nombre", "apellido", "clase", "rol"}].
create function app.gldmie_invitar(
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
  perform gldper_datos_vld(dato ->> 'nombre', dato ->> 'rol') from jsonb_array_elements(p_personajes) dato;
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

-- --------------------------------------------------------------------- Bajas
-- Si era officer, vuelve a raider, o al rango que tenía antes de la beta: al
-- reincorporarse no recupera permisos sin que el GM lo decida.
create function app.gldmie_dar_baja(p_gldmie_id bigint, p_motivo text default null) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie    gld_miembros;
  v_segusu_id bigint;
begin
  perform segper_permiso_vld('MIEMBROS');
  perform segusu_alcance_vld(p_gldmie_id);
  v_gldmie := gldmie_bloquear(p_gldmie_id);
  if v_gldmie.situacion <> 'ACTIVO' then
    raise exception 'Esa persona no está activa.';
  end if;
  if v_gldmie.rango = 'GM'
     and (select count(*) from gld_miembros gldmie where gldmie.rango = 'GM' and gldmie.situacion = 'ACTIVO') < 2 then
    raise exception 'Tiene que quedar al menos un GM.';
  end if;
  select segusu.id into v_segusu_id
  from seg_usuarios segusu where segusu.gldmie_id = p_gldmie_id and segusu.situacion <> 'ANULADO';
  if v_segusu_id is not null then
    perform segusu_olvidar_dispositivos(v_segusu_id);
  end if;
  update gld_miembros
  set situacion = 'INACTIVO',
      fecha_baja = hoy(),
      motivo_baja = limpio(p_motivo),
      rango = case when rango in ('GM', 'OFFICER') then coalesce(rango_previo, 'RAIDER') else rango end,
      rango_previo = null
  where id = p_gldmie_id;
  update seg_permisos_usuarios set situacion = 'INACTIVO' where situacion = 'ACTIVO' and segusu_id = v_segusu_id;
  update gld_banco_pedidos set estado = 'CANCELADO', resuelto_el = now()
  where gldmie_id = p_gldmie_id and estado = 'PENDIENTE';
  -- Sale de los grupos y de la anotación de las raids abiertas.
  update gld_grupos set situacion = 'ANULADO'
  where situacion <> 'ANULADO'
    and gldper_id in (select gldper.id from gld_personajes gldper where gldper.gldmie_id = p_gldmie_id)
    and gldeve_id in (select gldeve.id from gld_eventos gldeve where gldeve.estado = 'ABIERTO');
  update gld_respuestas set situacion = 'ANULADO'
  where situacion <> 'ANULADO'
    and gldper_id in (select gldper.id from gld_personajes gldper where gldper.gldmie_id = p_gldmie_id)
    and gldeve_id in (select gldeve.id from gld_eventos gldeve where gldeve.estado = 'ABIERTO');
  perform segaud_registrar('BAJA', p_gldmie_id, limpio(p_motivo));
end $$;

-- La fecha y el motivo de la baja anterior quedan en seg_auditorias.
create function app.gldmie_reincorporar(p_gldmie_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('MIEMBROS');
  update gld_miembros set situacion = 'ACTIVO', fecha_baja = null, motivo_baja = null
  where id = p_gldmie_id and situacion = 'INACTIVO';
  if not found then
    raise exception 'Esa persona no está de baja.';
  end if;
  perform segaud_registrar('REINGRESO', p_gldmie_id);
end $$;

-- ---------------------------------------------------------------- Personajes
-- Bloquea un personaje de quien mira la app y lo devuelve.
create function app.gldper_propio_vld(p_gldper_id bigint) returns gld_personajes
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldper gld_personajes;
begin
  perform segusu_sesion_vld();
  select * into v_gldper from gld_personajes
  where id = p_gldper_id and situacion = 'ACTIVO' and gldmie_id = (select segusu_obtener_gldmie_id())
  for update;
  if not found then
    raise exception 'Ese personaje no está en tu cuenta.';
  end if;
  return v_gldper;
end $$;

create function app.gldper_agregar(p_nombre text, p_apellido text, p_clase text, p_rol text) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_maximo constant integer := 10;
  v_tenia  integer;
begin
  perform segusu_sesion_vld();
  perform gldper_datos_vld(p_nombre, p_rol);
  v_tenia := gldper_contar(segusu_obtener_gldmie_id());
  if v_tenia >= c_maximo then
    raise exception 'Ya tenés % personajes, que es el máximo.', c_maximo;
  end if;
  return gldper_sumar(segusu_obtener_gldmie_id(), p_nombre, p_apellido, p_clase, p_rol, v_tenia = 0, false);
end $$;

create function app.gldper_corregir(p_gldper_id bigint, p_nombre text, p_apellido text, p_clase text, p_rol text)
returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldper gld_personajes := gldper_propio_vld(p_gldper_id);
begin
  perform gldper_datos_vld(p_nombre, p_rol);
  update gld_personajes
  set nombre = initcap(btrim(p_nombre)),
      apellido = initcap(limpio(p_apellido)),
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

create function app.gldper_elegir_principal(p_gldper_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform gldper_propio_vld(p_gldper_id);
  perform gldper_hacer_principal(p_gldper_id);
end $$;

create function app.gldper_quitar(p_gldper_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  if (gldper_propio_vld(p_gldper_id)).es_principal = 'S' then
    raise exception 'Es tu personaje principal. Elegí otro como principal y después quitalo.';
  end if;
  if exists (
       select 1
       from gld_eventos gldeve
       where gldeve.estado = 'ABIERTO'
         and (exists (select 1 from gld_respuestas gldres
                      where gldres.gldeve_id = gldeve.id and gldres.gldper_id = p_gldper_id and gldres.situacion = 'ACTIVO')
              or exists (select 1 from gld_grupos gldgru
                         where gldgru.gldeve_id = gldeve.id and gldgru.gldper_id = p_gldper_id
                           and gldgru.situacion = 'ACTIVO'))) then
    raise exception 'Está anotado en una raid abierta. Respondé con otro personaje y después quitalo.';
  end if;
  update gld_personajes set situacion = 'ANULADO' where id = p_gldper_id;
end $$;

create function app.gldnot_anotar(p_gldmie_id bigint, p_texto text) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  perform segper_permiso_vld('NOTAS');
  if p_gldmie_id is null then
    raise exception 'Falta sobre quién es la nota.';
  end if;
  if limpio(p_texto) is null then
    raise exception 'La nota está vacía.';
  end if;
  insert into gld_notas (gldmie_id, texto) values (p_gldmie_id, p_texto) returning id into v_id;
  return v_id;
end $$;

-- --------------------------------------------------------------------- Banco
create function app.gldbst_cantidad_vld(p_cantidad numeric, p_minimo integer default 1) returns void
language plpgsql immutable set search_path = app, public, extensions, pg_temp as $$
declare
  c_maxima constant integer := 1000000;
begin
  if p_cantidad is null or p_cantidad not between p_minimo and c_maxima or p_cantidad <> trunc(p_cantidad) then
    raise exception 'La cantidad tiene que ser un número entero, de % a %.', p_minimo, c_maxima;
  end if;
end $$;

create function app.gldite_elegido_vld(p_id bigint) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  if not exists (select 1 from gld_items gldite where gldite.id = p_id) then
    raise exception 'Elegí un ítem de la lista.';
  end if;
end $$;

-- Bloquea el stock del ítem, así dos entregas a la vez no sacan de más. Si todavía
-- no tenía, lo crea en cero.
create function app.gldbst_bloquear(p_gldite_id bigint) returns gld_banco_stocks
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldbst gld_banco_stocks;
begin
  insert into gld_banco_stocks (gldite_id, cantidad) values (p_gldite_id, 0)
  on conflict (gldite_id) where situacion <> 'ANULADO' do nothing;
  select * into v_gldbst from gld_banco_stocks where gldite_id = p_gldite_id and situacion = 'ACTIVO' for update;
  return v_gldbst;
end $$;

-- Cambia el stock de un ítem y deja el movimiento en el registro público.
create function app.gldbst_asentar(
  p_tipo text, p_gldmie_id bigint, p_gldite_id bigint, p_cantidad integer, p_gldbpe_id bigint default null) returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldbst gld_banco_stocks := gldbst_bloquear(p_gldite_id);
  v_quedan integer := v_gldbst.cantidad + case when p_tipo = 'RETIRO' then -p_cantidad else p_cantidad end;
  v_id     bigint;
begin
  if v_quedan < 0 then
    raise exception 'En el banco no hay esa cantidad.';
  end if;
  update gld_banco_stocks set cantidad = v_quedan where id = v_gldbst.id;
  insert into gld_banco_movimientos (tipo, gldmie_id, gldite_id, cantidad, quedan, gldbpe_id)
  values (p_tipo, p_gldmie_id, p_gldite_id, p_cantidad, v_quedan, p_gldbpe_id)
  returning id into v_id;
  return v_id;
end $$;

create function app.gldbpe_pedir(p_gldite_id bigint, p_cantidad numeric) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  perform segusu_sesion_vld();
  perform gldite_elegido_vld(p_gldite_id);
  perform gldbst_cantidad_vld(p_cantidad);
  if p_cantidad > coalesce((
       select gldbst.cantidad from gld_banco_stocks gldbst
       where gldbst.gldite_id = p_gldite_id and gldbst.situacion = 'ACTIVO'), 0) then
    raise exception 'En el banco no hay esa cantidad.';
  end if;
  insert into gld_banco_pedidos (gldmie_id, gldite_id, cantidad)
  values (segusu_obtener_gldmie_id(), p_gldite_id, p_cantidad)
  returning id into v_id;
  return v_id;
end $$;

create function app.gldbpe_cancelar(p_gldbpe_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_sesion_vld();
  update gld_banco_pedidos set estado = 'CANCELADO', resuelto_el = now()
  where id = p_gldbpe_id and gldmie_id = (select segusu_obtener_gldmie_id()) and estado = 'PENDIENTE';
  if not found then
    raise exception 'Esa solicitud no es tuya o ya se resolvió.';
  end if;
end $$;

-- Entrega lo pedido o menos, si no alcanzaba, y lo descuenta del banco.
create function app.gldbpe_entregar(p_gldbpe_id bigint, p_cantidad numeric default null) returns bigint
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldbpe   gld_banco_pedidos;
  v_cantidad integer;
  v_id       bigint;
begin
  perform segper_permiso_vld('BANCO');
  select * into v_gldbpe from gld_banco_pedidos where id = p_gldbpe_id for update;
  if not found then
    raise exception 'Esa solicitud no existe.';
  end if;
  if v_gldbpe.estado <> 'PENDIENTE' then
    raise exception 'Esa solicitud ya se resolvió.';
  end if;
  perform gldbst_cantidad_vld(coalesce(p_cantidad, v_gldbpe.cantidad));
  v_cantidad := coalesce(p_cantidad, v_gldbpe.cantidad);
  if v_cantidad > v_gldbpe.cantidad then
    raise exception 'Pidió %: no se puede entregar más.', v_gldbpe.cantidad;
  end if;
  v_id := gldbst_asentar('RETIRO', v_gldbpe.gldmie_id, v_gldbpe.gldite_id, v_cantidad, p_gldbpe_id);
  update gld_banco_pedidos
  set estado = 'ENTREGADO', entregado = v_cantidad, segusu_id = (select segusu_obtener_id()), resuelto_el = now()
  where id = p_gldbpe_id;
  return v_id;
end $$;

create function app.gldbpe_rechazar(p_gldbpe_id bigint, p_motivo text default null) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('BANCO');
  update gld_banco_pedidos
  set estado = 'RECHAZADO', motivo = limpio(p_motivo), segusu_id = (select segusu_obtener_id()), resuelto_el = now()
  where id = p_gldbpe_id and estado = 'PENDIENTE';
  if not found then
    raise exception 'Esa solicitud ya se resolvió.';
  end if;
end $$;

-- Deja cada ítem en la cantidad contada. Si alguien movió ese stock mientras la
-- planilla estaba abierta, avisa en lugar de pisarlo. Con p_gldmie_id, la diferencia
-- queda como depósito o retiro de esa persona; sin él, como ajuste de quien cuenta.
-- p_cambios: [{"gldite", "idJuego", "nombre", "ingles", "calidad", "tipo", "icono", "habia", "cantidad"}]
create function app.gldbst_actualizar(p_cambios jsonb, p_gldmie_id bigint default null) returns integer
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_cambio     record;
  v_gldite_id  bigint;
  v_gldbst     gld_banco_stocks;
  v_diferencia integer;
  v_cuantos    integer := 0;
begin
  perform segper_permiso_vld('BANCO');
  if p_gldmie_id is not null
     and not exists (select 1 from gld_miembros gldmie where gldmie.id = p_gldmie_id and gldmie.situacion = 'ACTIVO') then
    raise exception 'Elegí a alguien de la lista.';
  end if;
  -- Siempre en el mismo orden, así dos planillas a la vez no se traban entre sí.
  for v_cambio in
    select *
    from jsonb_to_recordset(coalesce(p_cambios, '[]')) cambio (
      gldite bigint, "idJuego" integer, nombre text, ingles text, calidad text, tipo text, icono text,
      habia numeric, cantidad numeric)
    order by cambio.gldite nulls last, cambio.nombre
  loop
    v_gldite_id := coalesce(v_cambio.gldite, gldite_obtener_id(
      v_cambio.nombre, v_cambio."idJuego", v_cambio.tipo, v_cambio.calidad, v_cambio.icono, v_cambio.ingles));
    perform gldite_elegido_vld(v_gldite_id);
    perform gldbst_cantidad_vld(v_cambio.cantidad, 0);
    v_gldbst := gldbst_bloquear(v_gldite_id);
    if v_gldbst.cantidad <> coalesce(v_cambio.habia, 0) then
      raise exception 'Mientras editabas cambió %: ahora hay %. Actualizá la página y revisalo.',
        (select gldite.nombre from gld_items gldite where gldite.id = v_gldite_id), v_gldbst.cantidad;
    end if;
    v_diferencia := v_cambio.cantidad - v_gldbst.cantidad;
    if v_diferencia <> 0 then
      if p_gldmie_id is null then
        perform gldbst_asentar('AJUSTE', segusu_obtener_gldmie_id(), v_gldite_id, v_diferencia);
      else
        perform gldbst_asentar(case when v_diferencia > 0 then 'DEPOSITO' else 'RETIRO' end, p_gldmie_id, v_gldite_id,
                               abs(v_diferencia));
      end if;
      v_cuantos := v_cuantos + 1;
    end if;
  end loop;
  return v_cuantos;
end $$;

-- ------------------------------------------------------------------- Discord
create extension if not exists http with schema extensions;

create function app.gldint_conectar(p_url text) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_gm_vld();
  if p_url is null
     or p_url !~ '^https://(ptb\.|canary\.)?discord(app)?\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then
    raise exception 'Esa no es la URL de un webhook de Discord.';
  end if;
  insert into gld_integraciones (codigo, url) values ('DISCORD', p_url)
  on conflict (codigo) do update set url = excluded.url, situacion = 'ACTIVO';
  perform segaud_registrar('DISCORD_CONECTADO');
end $$;

-- Manda el mensaje al canal. Devuelve qué pasó si no se pudo, o nada si salió bien:
-- que falle Discord no deshace los avisos de la app. La URL no sale nunca de acá.
create function app.gldint_publicar(p_mensaje text) returns text
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  c_largo_discord constant integer := 2000;
  v_url    text;
  v_codigo integer;
begin
  perform segper_permiso_vld('GRUPOS');
  select gldint.url into v_url
  from gld_integraciones gldint where gldint.codigo = 'DISCORD' and gldint.situacion = 'ACTIVO';
  if v_url is null then
    return 'Discord todavía no está conectado.';
  end if;
  begin
    perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
    -- Sin menciones: un personaje llamado @everyone no puede avisarle a todo el
    -- servidor.
    select respuesta.status into v_codigo
    from http(('POST', v_url, array[http_header('User-Agent', 'ForjadosEnAzeroth (https://discord.com, 1.0)')],
               'application/json',
               jsonb_build_object('content', left(p_mensaje, c_largo_discord),
                                  'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb))::text)::http_request) respuesta;
  exception
    when others then
      raise log 'Discord: %', sqlstate;
      return 'No se pudo llegar a Discord. Los avisos de la app salieron igual.';
  end;
  if v_codigo between 200 and 299 then
    return null;
  end if;
  return 'Discord no aceptó el mensaje (código ' || v_codigo || '). Los avisos de la app salieron igual.';
end $$;
