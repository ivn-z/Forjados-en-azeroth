-- =============================================================================
-- Forjados en Azeroth: sesión, permisos y cuentas
-- =============================================================================
-- Las reglas son las de la app anterior. Lo que cambia es dónde vive cada cosa:
--   la sesión     el token de Supabase Auth (auth.uid) en lugar de APEX
--   la contraseña auth.users, con bcrypt, en lugar de SEG_CREDENCIALES
--
-- Los mensajes de raise exception son para la persona: la web los muestra tal
-- cual. Cualquier otro error se muestra como "No se pudo completar la operación".
-- =============================================================================

-- ------------------------------------------------------------ Datos de apoyo
create function app.limpio(p_texto text) returns text
language sql immutable set search_path = app, public, extensions, pg_temp as $$
  select nullif(btrim(p_texto), '')
$$;

-- La guild se maneja con la hora de Argentina.
create function app.segpar_obtener_hora(p_fecha timestamptz default now()) returns timestamp
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select p_fecha at time zone 'America/Argentina/Buenos_Aires'
$$;

create function app.hoy() returns date
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select segpar_obtener_hora()::date
$$;

create function app.segpar_obtener(p_codigo text) returns bigint
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select segpar.valor from seg_parametros segpar where segpar.codigo = p_codigo
$$;

create function app.segpar_es_beta() returns boolean
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select coalesce(segpar_obtener('BETA_ABIERTA') = 1, false)
$$;

create function app.segper_obtener_id(p_codigo text) returns bigint
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  select segper.id into v_id
  from seg_permisos segper
  where segper.codigo = p_codigo
    and segper.situacion = 'ACTIVO';
  if v_id is null then
    raise exception 'Ese permiso no existe.';
  end if;
  return v_id;
end $$;

-- Miembro al que pertenece una cuenta.
create function app.segusu_obtener_miembro(p_segusu_id bigint) returns bigint
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie_id bigint;
begin
  select segusu.gldmie_id into v_gldmie_id
  from seg_usuarios segusu
  where segusu.id = p_segusu_id
    and segusu.situacion <> 'ANULADO';
  if v_gldmie_id is null then
    raise exception 'Esa cuenta no existe.';
  end if;
  return v_gldmie_id;
end $$;

-- -------------------------------------------------------------------- Sesión
-- Quien está bloqueado o de baja deja de existir para la app en el acto, aunque
-- su token todavía no haya vencido. Lo mismo si se cerró su sesión desde otro lado.
create function app.segusu_obtener_sesion() returns bigint
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select segusu.id
  from seg_usuarios segusu
  join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
  join auth.sessions sesion on sesion.user_id = segusu.auth_id
       and sesion.id = (select nullif(auth.jwt() ->> 'session_id', '')::uuid)
  where segusu.auth_id = (select auth.uid())
    and segusu.situacion = 'ACTIVO'
    and gldmie.situacion = 'ACTIVO'
$$;

-- Casi siempre es la persona de la sesión. Es otra solo si quien inició sesión es
-- GM y pidió la vista previa.
create function app.segusu_obtener_id() returns bigint
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select coalesce(visto.id, segusu.id)
  from seg_usuarios segusu
  join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
  left join (seg_usuarios visto
             join gld_miembros gldmie_visto on gldmie_visto.id = visto.gldmie_id
                  and gldmie_visto.situacion = 'ACTIVO')
       on visto.id = segusu.segusu_id and gldmie.rango = 'GM'
  where segusu.id = (select segusu_obtener_sesion())
$$;

create function app.segusu_obtener_gldmie_id() returns bigint
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select segusu.gldmie_id from seg_usuarios segusu where segusu.id = (select segusu_obtener_id())
$$;

create function app.segusu_en_vista_previa() returns boolean
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select coalesce(segusu_obtener_id() <> segusu_obtener_sesion(), false)
$$;

create function app.segusu_esta_activo() returns boolean
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select segusu_obtener_id() is not null
$$;

create function app.segusu_es_gm() returns boolean
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select exists (
    select 1 from gld_miembros gldmie where gldmie.id = (select segusu_obtener_gldmie_id()) and gldmie.rango = 'GM')
$$;

-- ------------------------------------------------------------------ Permisos
-- El GM puede todo. Un officer, lo que le dio el GM; con la beta abierta, todo.
create function app.segper_puede(p_codigo text) returns boolean
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select exists (
    select 1
    from seg_usuarios segusu
    join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
    where segusu.id = (select segusu_obtener_id())
      and (gldmie.rango = 'GM'
           or (gldmie.rango = 'OFFICER'
               and ((select segpar_es_beta())
                    or exists (
                      select 1
                      from seg_permisos_usuarios segpus
                      join seg_permisos segper on segper.id = segpus.segper_id
                      where segpus.segusu_id = segusu.id
                        and segpus.situacion = 'ACTIVO'
                        and segper.situacion = 'ACTIVO'
                        and segper.codigo = p_codigo)))))
$$;

create function app.segusu_sesion_vld() returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  if not segusu_esta_activo() then
    raise exception 'Tu sesión no está activa.';
  end if;
  if segusu_en_vista_previa() then
    raise exception 'En la vista previa no se puede modificar nada.';
  end if;
end $$;

create function app.segper_permiso_vld(p_codigo text) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_sesion_vld();
  if not segper_puede(p_codigo) then
    raise exception 'No tenés permiso para hacer esto.';
  end if;
end $$;

create function app.segusu_gm_vld() returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_sesion_vld();
  if not segusu_es_gm() then
    raise exception 'Esto lo puede hacer solo el GM.';
  end if;
end $$;

-- Sin este control, un officer podría generarse un código para la cuenta del GM y
-- entrar con ella.
create function app.segusu_alcance_vld(p_gldmie_id bigint) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_rango varchar(10);
begin
  select gldmie.rango into v_rango
  from gld_miembros gldmie
  where gldmie.id = p_gldmie_id
    and gldmie.situacion <> 'ANULADO';
  if v_rango is null then
    raise exception 'Esa persona no existe.';
  end if;
  if v_rango in ('GM', 'OFFICER') and not segusu_es_gm() then
    raise exception 'Sobre un officer o el GM decide solo el GM.';
  end if;
end $$;

-- ----------------------------------------------------------------- Auditoría
create function app.segaud_registrar(p_accion text, p_gldmie_id bigint default null, p_detalle text default null)
returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  insert into seg_auditorias (accion, gldmie_id, detalle)
  values (p_accion, p_gldmie_id, left(p_detalle, 400));
end $$;

-- --------------------------------------------------- Validaciones compartidas
create function app.segusu_usuario_vld(p_usuario text) returns void
language plpgsql immutable set search_path = app, public, extensions, pg_temp as $$
begin
  if p_usuario is null or p_usuario !~ '^[A-Za-z0-9._-]{3,30}$' then
    raise exception 'El usuario lleva de 3 a 30 letras, números, puntos o guiones, sin espacios.';
  end if;
end $$;

-- El tope son 72 bytes porque bcrypt no mira más allá: sin este control, dos
-- contraseñas largas que empiezan igual serían la misma.
create function app.segcre_clave_vld(p_usuario text, p_clave text) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_minimo integer := segpar_obtener('CLAVE_MINIMO');
begin
  if p_clave is null or length(p_clave) < v_minimo then
    raise exception 'La contraseña tiene que tener al menos % caracteres.', v_minimo;
  end if;
  if octet_length(p_clave) > 72 then
    raise exception 'La contraseña es demasiado larga: usá hasta 70 caracteres.';
  end if;
  if position(upper(p_usuario) in upper(p_clave)) > 0 then
    raise exception 'La contraseña no puede incluir tu usuario.';
  end if;
end $$;

create function app.gldper_datos_vld(p_nombre text, p_rol text) returns void
language plpgsql immutable set search_path = app, public, extensions, pg_temp as $$
begin
  if limpio(p_nombre) is null then
    raise exception 'Falta el nombre del personaje.';
  end if;
  if p_rol is null or p_rol not in ('TANQUE', 'HEALER', 'DPS') then
    raise exception 'Elegí un rol de la lista.';
  end if;
end $$;

create function app.gldper_elegido_vld(p_id bigint) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  if not exists (select 1 from gld_personajes gldper where gldper.id = p_id and gldper.situacion = 'ACTIVO') then
    raise exception 'Elegí un personaje de la lista.';
  end if;
end $$;

create function app.gldcla_obtener_id(p_codigo text) returns bigint
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  select gldcla.id into v_id
  from gld_clases gldcla
  where gldcla.codigo = p_codigo
    and gldcla.situacion = 'ACTIVO';
  if v_id is null then
    raise exception 'Elegí una clase de la lista.';
  end if;
  return v_id;
end $$;

-- Deja a un personaje como principal. El miembro lleva su nombre.
create function app.gldper_hacer_principal(p_gldper_id bigint) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldper gld_personajes;
begin
  select * into v_gldper from gld_personajes where id = p_gldper_id for update;
  if not found then
    raise exception 'Ese personaje no está en tu cuenta.';
  end if;
  -- Primero deja de serlo el anterior, porque hay uno solo.
  update gld_personajes set es_principal = 'N'
  where gldmie_id = v_gldper.gldmie_id and es_principal = 'S' and id <> p_gldper_id;
  update gld_personajes set es_principal = 'S' where id = p_gldper_id;
  update gld_miembros set nombre = v_gldper.nombre where id = v_gldper.gldmie_id;
end $$;

-- ------------------------------------------- El servicio de cuentas de Supabase
-- Las cuentas nacen y cambian solo desde las funciones de acá. La clave publicable la
-- puede tener cualquiera: sin esto, alcanzaría para registrarse hablándole directo al
-- servicio, o para cambiarse la dirección con la que entra.
create function app.auth_users_cuidar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'supabase_auth_admin'
     and (tg_op = 'INSERT'
          or (new.email, new.phone, new.email_change, new.phone_change)
             is distinct from (old.email, old.phone, old.email_change, old.phone_change)) then
    raise exception 'Las cuentas se crean y se cambian desde la app.';
  end if;
  return new;
end $$;

create trigger forjados_cuidar_cuentas
before insert or update of email, phone, email_change, phone_change on auth.users
for each row execute function app.auth_users_cuidar();

-- --------------------------------------------------------------- Contraseñas
-- ¿Ya eligió su contraseña? Si no, es alguien que todavía no entró nunca.
create function app.segusu_tiene_clave(p_segusu_id bigint) returns boolean
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select exists (select 1 from seg_usuarios segusu where segusu.id = p_segusu_id and segusu.auth_id is not null)
$$;

-- Guarda la contraseña donde la espera Supabase Auth: con bcrypt, en auth.users.
-- La primera vez le crea la cuenta. No hay correo: la dirección es de relleno, y
-- .invalid garantiza que nunca sea de nadie.
create function app.segcre_guardar(p_segusu_id bigint, p_clave text) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_segusu seg_usuarios;
  v_hash   text := crypt(p_clave, gen_salt('bf', 10));
  v_correo text;
begin
  select * into v_segusu from seg_usuarios where id = p_segusu_id for update;
  if v_segusu.auth_id is not null then
    update auth.users
    set encrypted_password = v_hash, banned_until = null, updated_at = now()
    where id = v_segusu.auth_id;
    return;
  end if;
  v_segusu.auth_id := gen_random_uuid();
  v_correo := lower(v_segusu.usuario) || '@forjados.invalid';
  -- Los textos vacíos no pueden faltar: con null, Supabase Auth falla al leerlos.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values (
    '00000000-0000-0000-0000-000000000000', v_segusu.auth_id, 'authenticated', 'authenticated', v_correo, v_hash, now(),
    '{"provider": "email", "providers": ["email"]}', jsonb_build_object('usuario', v_segusu.usuario), now(), now(),
    '', '', '', '');
  insert into auth.identities (
    user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (
    v_segusu.auth_id, v_segusu.auth_id::text, 'email',
    jsonb_build_object('sub', v_segusu.auth_id::text, 'email', v_correo, 'email_verified', true, 'phone_verified', false),
    now(), now(), now());
  update seg_usuarios set auth_id = v_segusu.auth_id where id = p_segusu_id;
end $$;

-- Cierra sus sesiones en todos lados. Con p_menos, deja abierta esa.
create function app.segusu_olvidar_dispositivos(p_segusu_id bigint, p_menos uuid default null) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  if p_segusu_id is null then
    raise exception 'Falta indicar la cuenta.';
  end if;
  delete from auth.sessions
  where user_id = (select segusu.auth_id from seg_usuarios segusu where segusu.id = p_segusu_id)
    and id is distinct from p_menos;
end $$;

-- ------------------------------------------------------------------- Ingreso
-- Al entrar bien se limpia el conteo y termina la vista previa. Con varios fallos
-- seguidos la cuenta queda frenada unos minutos, también para Supabase Auth.
create function app.segusu_anotar_ingreso(p_segusu_id bigint, p_correcto boolean) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_segusu seg_usuarios;
begin
  if p_correcto then
    update seg_usuarios
    set intentos_fallidos = 0, bloqueado_hasta = null, ultimo_ingreso = now(), segusu_id = null
    where id = p_segusu_id;
    return;
  end if;
  update seg_usuarios
  set bloqueado_hasta = case
        when intentos_fallidos + 1 >= segpar_obtener('BLOQUEO_INTENTOS')
        then now() + segpar_obtener('BLOQUEO_MINUTOS') * interval '1 minute'
        else bloqueado_hasta
      end,
      intentos_fallidos = case
        when intentos_fallidos + 1 >= segpar_obtener('BLOQUEO_INTENTOS') then 0
        else intentos_fallidos + 1
      end
  where id = p_segusu_id
  returning * into v_segusu;
  if v_segusu.bloqueado_hasta > now() then
    update auth.users set banned_until = v_segusu.bloqueado_hasta where id = v_segusu.auth_id;
  end if;
end $$;

-- Devuelve la dirección con la que se abre la sesión en Supabase Auth, o nada si
-- el usuario o la contraseña no van. No lanza error, así el conteo queda guardado.
create function app.segusu_autenticar(p_usuario text, p_clave text) returns text
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_segusu_id  bigint;
  v_correo     text;
  v_hash       text;
  v_habilitado boolean;
  v_correcto   boolean;
begin
  if limpio(p_usuario) is null or p_clave is null or octet_length(p_clave) > 72 then
    return null;
  end if;
  select segusu.id,
         cuenta.email,
         cuenta.encrypted_password,
         gldmie.situacion = 'ACTIVO' and segusu.situacion = 'ACTIVO'
           and coalesce(segusu.bloqueado_hasta <= now(), true)
  into v_segusu_id, v_correo, v_hash, v_habilitado
  from seg_usuarios segusu
  join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
  join auth.users cuenta on cuenta.id = segusu.auth_id
  where segusu.usuario = upper(btrim(p_usuario))
    and segusu.situacion <> 'ANULADO';
  -- Se hace la misma cuenta para que la demora no delate si el usuario existe.
  v_correcto := coalesce(crypt(p_clave, coalesce(v_hash, gen_salt('bf', 10))) = v_hash, false);
  if v_segusu_id is null or not v_habilitado then
    return null;
  end if;
  perform segusu_anotar_ingreso(v_segusu_id, v_correcto);
  return case when v_correcto then v_correo end;
end $$;

-- ------------------------------------------------------------------- Cuentas
-- Crea miembro, personaje, cuenta y contraseña.
create function app.segusu_crear_persona(
  p_rango     text,
  p_situacion text,
  p_usuario   text,
  p_clave     text,
  p_nombre    text,
  p_apellido  text,
  p_clase     text,
  p_rol       text,
  p_mensaje   text default null,
  p_discord   text default null) returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_usuario   varchar(30) := upper(btrim(p_usuario));
  v_nombre    varchar(40) := initcap(btrim(p_nombre));
  v_gldmie_id bigint;
  v_segusu_id bigint;
begin
  perform set_config('app.usuario', v_usuario, true);
  insert into gld_miembros (nombre, rango, situacion, fecha_alta, mensaje_ingreso, discord)
  values (v_nombre, p_rango, p_situacion, case when p_situacion = 'ACTIVO' then hoy() end,
          limpio(p_mensaje), limpio(p_discord))
  returning id into v_gldmie_id;
  insert into gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol)
  values (v_gldmie_id, gldcla_obtener_id(p_clase), v_nombre, initcap(limpio(p_apellido)), p_rol);
  insert into seg_usuarios (gldmie_id, usuario) values (v_gldmie_id, v_usuario) returning id into v_segusu_id;
  perform segcre_guardar(v_segusu_id, p_clave);
  return v_gldmie_id;
exception
  when unique_violation then
    raise exception 'Ese usuario o ese personaje ya está registrado.';
end $$;

-- Con la beta abierta, todos juegan de officer. El rango que les tocaba queda
-- guardado, para devolvérselo cuando termine.
create function app.segusu_sumar_a_beta(p_gldmie_id bigint) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  update gld_miembros
  set situacion = 'ACTIVO',
      fecha_alta = coalesce(fecha_alta, hoy()),
      rango_previo = rango,
      rango = 'OFFICER'
  where id = p_gldmie_id
    and situacion in ('NUEVO', 'ACTIVO')
    and rango not in ('GM', 'OFFICER');
  if found then
    perform segaud_registrar('RANGO', p_gldmie_id, 'OFFICER, por la beta');
  end if;
end $$;

-- Queda en NUEVO hasta que lo acepte un officer. Con la beta abierta, ya entra.
create function app.segusu_registrar(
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
  perform gldper_datos_vld(p_personaje, p_rol);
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

-- Devuelve el motivo si la contraseña actual no va. No lo lanza como error, así el
-- intento fallido queda contado igual que en el ingreso.
create function app.segusu_cambiar_clave(p_actual text, p_nueva text) returns text
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_usuario varchar(30);
begin
  perform segusu_sesion_vld();
  select segusu.usuario into v_usuario from seg_usuarios segusu where segusu.id = (select segusu_obtener_id());
  perform segcre_clave_vld(v_usuario, p_nueva);
  if segusu_autenticar(v_usuario, p_actual) is null then
    return 'La contraseña actual no es correcta.';
  end if;
  perform segcre_guardar(segusu_obtener_id(), p_nueva);
  perform segusu_olvidar_dispositivos(segusu_obtener_id(), (auth.jwt() ->> 'session_id')::uuid);
  perform segaud_registrar('CLAVE_CAMBIADA', segusu_obtener_gldmie_id());
  return null;
end $$;

-- ------------------------------------------------------------------- Códigos
-- Letras de los códigos: sin I, L, O ni U, que se confunden al copiarlas a mano.
create function app.segcod_inventar() returns text
language plpgsql volatile set search_path = app, public, extensions, pg_temp as $$
declare
  c_letras constant text  := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_azar   constant bytea := gen_random_bytes(12);
  v_codigo text := '';
begin
  -- Son 32 letras: cada byte al azar elige una, todas con la misma chance.
  for i in 0 .. 11 loop
    v_codigo := v_codigo || substr(c_letras, get_byte(v_azar, i) % 32 + 1, 1);
  end loop;
  return v_codigo;
end $$;

create function app.segcod_mostrar(p_codigo text) returns text
language sql immutable set search_path = app, public, extensions, pg_temp as $$
  select substr(p_codigo, 1, 4) || '-' || substr(p_codigo, 5, 4) || '-' || substr(p_codigo, 9, 4)
$$;

-- Da lo mismo si lo escriben en minúscula, sin guiones, o con O por cero.
create function app.segcod_resumir(p_codigo text) returns bytea
language sql immutable set search_path = app, public, extensions, pg_temp as $$
  select sha256(convert_to(
    translate(upper(replace(replace(left(p_codigo, 100), '-', ''), ' ', '')), 'OIL', '011'), 'UTF8'))
$$;

-- Código de un solo uso. El anterior, si quedaba uno sin usar, deja de servir. Una
-- invitación dura más que un código para cambiar la contraseña.
create function app.segcod_emitir(p_segusu_id bigint, out codigo text, out vence_el timestamptz)
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_codigo text := segcod_inventar();
begin
  update seg_codigos set situacion = 'INACTIVO' where segusu_id = p_segusu_id and situacion = 'ACTIVO';
  vence_el := now() + interval '1 hour' * segpar_obtener(
    case when segusu_tiene_clave(p_segusu_id) then 'CODIGO_HORAS' else 'INVITACION_HORAS' end);
  insert into seg_codigos (segusu_id, codigo_hash, vence_el) values (p_segusu_id, segcod_resumir(v_codigo), vence_el);
  codigo := segcod_mostrar(v_codigo);
end $$;

-- Da un permiso. Si ya lo había tenido, reactiva el mismo registro.
create function app.segpus_activar(p_segusu_id bigint, p_segper_id bigint) returns bigint
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_id bigint;
begin
  insert into seg_permisos_usuarios (segusu_id, segper_id) values (p_segusu_id, p_segper_id)
  on conflict (segusu_id, segper_id) do update set situacion = 'ACTIVO'
  returning id into v_id;
  return v_id;
end $$;

-- Todo officer arranca con raids y banco. El GM suma o quita lo demás.
create function app.segpus_dar_iniciales(p_gldmie_id bigint) returns void
language plpgsql set search_path = app, public, extensions, pg_temp as $$
begin
  perform segpus_activar(segusu.id, segper.id)
  from seg_usuarios segusu
  join gld_miembros gldmie on gldmie.id = segusu.gldmie_id and gldmie.rango = 'OFFICER'
  join seg_permisos segper on segper.inicial = 'S' and segper.situacion = 'ACTIVO'
  where segusu.gldmie_id = p_gldmie_id
    and segusu.situacion <> 'ANULADO';
end $$;

-- Un usuario libre a partir del nombre: MALDRAK y, si ya está, MALDRAK2.
create function app.segusu_proponer(p_nombre text, p_segusu_id bigint default null) returns text
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_base text;
begin
  v_base := left(regexp_replace(
    translate(upper(p_nombre), 'ÁÀÂÄÃÅÉÈÊËÍÌÎÏÓÒÔÖÕØÚÙÛÜÝÑÇ', 'AAAAAAEEEEIIIIOOOOOOUUUUYNC'), '[^A-Z0-9]', '', 'g'), 27);
  v_base := coalesce(nullif(v_base, ''), 'RAIDER');
  return (
    select v_base || coalesce(nullif(numero, 1)::text, '')
    from generate_series(1, 999) numero
    where length(v_base || coalesce(nullif(numero, 1)::text, '')) >= 3
      and not exists (
        select 1
        from seg_usuarios segusu
        where segusu.usuario = v_base || coalesce(nullif(numero, 1)::text, '')
          and segusu.situacion <> 'ANULADO'
          and segusu.id is distinct from p_segusu_id)
    order by numero
    limit 1);
end $$;

create function app.segusu_invitar_vld(p_gldmie_id bigint) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
declare
  v_situacion varchar(30);
  v_bloqueada boolean;
  v_entro     boolean;
begin
  perform segusu_sesion_vld();
  if not segper_puede('MIEMBROS') and not segper_puede('CUENTAS') then
    raise exception 'No tenés permiso para hacer esto.';
  end if;
  perform segusu_alcance_vld(p_gldmie_id);
  select gldmie.situacion, coalesce(segusu.situacion = 'INACTIVO', false), segusu.auth_id is not null
  into v_situacion, v_bloqueada, v_entro
  from gld_miembros gldmie
  left join seg_usuarios segusu on segusu.gldmie_id = gldmie.id and segusu.situacion <> 'ANULADO'
  where gldmie.id = p_gldmie_id;
  if v_situacion <> 'ACTIVO' then
    raise exception 'Esa persona no está activa.';
  end if;
  if v_entro then
    raise exception 'Esa persona ya entró a la app. Si olvidó la contraseña, generale un código desde Cuentas.';
  end if;
  if v_bloqueada then
    raise exception 'Su cuenta está bloqueada. Primero desbloqueala desde Cuentas.';
  end if;
end $$;

create function app.segusu_invitar(p_gldmie_id bigint, out codigo text, out vence_el timestamptz)
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_segusu_id bigint;
begin
  perform segusu_invitar_vld(p_gldmie_id);
  select segusu.id into v_segusu_id
  from seg_usuarios segusu
  where segusu.gldmie_id = p_gldmie_id and segusu.situacion <> 'ANULADO';
  if v_segusu_id is null then
    insert into seg_usuarios (gldmie_id, usuario)
    select gldmie.id, segusu_proponer(gldmie.nombre) from gld_miembros gldmie where gldmie.id = p_gldmie_id
    returning id into v_segusu_id;
    perform segpus_dar_iniciales(p_gldmie_id);
  end if;
  select * into codigo, vence_el from segcod_emitir(v_segusu_id);
  perform segaud_registrar('INVITACION', p_gldmie_id);
exception
  when unique_violation then
    raise exception 'Otro officer la invitó recién. Actualizá la página.';
end $$;

-- Quien maneja cuentas, sobre la cuenta de alguien a su alcance.
create function app.segusu_cuenta_vld(p_segusu_id bigint) returns void
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  perform segper_permiso_vld('CUENTAS');
  perform segusu_alcance_vld(segusu_obtener_miembro(p_segusu_id));
end $$;

create function app.segcod_generar(p_segusu_id bigint, out codigo text, out vence_el timestamptz)
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_cuenta_vld(p_segusu_id);
  select * into codigo, vence_el from segcod_emitir(p_segusu_id);
  perform segaud_registrar('CODIGO_GENERADO', segusu_obtener_miembro(p_segusu_id));
end $$;

-- Cuenta a la que pertenece un código que todavía sirve.
create function app.segcod_obtener(p_codigo text, out segcod_id bigint, out segusu_id bigint)
language plpgsql stable set search_path = app, public, extensions, pg_temp as $$
begin
  select segcod.id, segcod.segusu_id into segcod_id, segusu_id
  from seg_codigos segcod
  join seg_usuarios segusu on segusu.id = segcod.segusu_id
  join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
  where segcod.codigo_hash = segcod_resumir(p_codigo)
    and segcod.situacion = 'ACTIVO'
    and segcod.vence_el > now()
    and segusu.situacion = 'ACTIVO'
    and gldmie.situacion = 'ACTIVO';
  if segcod_id is null then
    raise exception 'El código no es válido o ya venció.';
  end if;
end $$;

-- De quién es el código y qué hay que elegir. La primera vez, el usuario y cuál de
-- sus personajes es el principal; después, solo la contraseña nueva.
create function app.segcod_abrir(p_codigo text) returns jsonb
language plpgsql stable security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_segusu_id bigint;
  v_primera   boolean;
begin
  select segcod.segusu_id into v_segusu_id from segcod_obtener(p_codigo) segcod;
  v_primera := not segusu_tiene_clave(v_segusu_id);
  return (
    select jsonb_build_object(
      'nombre', gldmie.nombre,
      'usuario', segusu.usuario,
      'primera', v_primera,
      'personajes', case when v_primera then (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', gldper.id,
                 'nombre', concat_ws(' ', gldper.nombre, gldper.apellido),
                 'clase', gldcla.nombre,
                 'rol', gldper.rol,
                 'usuario', segusu_proponer(gldper.nombre, segusu.id))
               order by gldper.es_principal desc, gldper.nombre), '[]')
        from gld_personajes gldper
        join gld_clases gldcla on gldcla.id = gldper.gldcla_id
        where gldper.gldmie_id = segusu.gldmie_id
          and gldper.situacion = 'ACTIVO') else '[]' end)
    from seg_usuarios segusu
    join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
    where segusu.id = v_segusu_id);
end $$;

-- Devuelve el usuario con el que va a entrar. Con un solo personaje, no hace falta
-- elegir el principal.
create function app.segcod_usar(p_codigo text, p_nueva text, p_gldper_id bigint default null, p_usuario text default null)
returns text
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_segcod_id bigint;
  v_segusu_id bigint;
  v_segusu    seg_usuarios;
  v_primera   boolean;
  v_usuario   text;
  v_gldper_id bigint;
begin
  select segcod.segcod_id, segcod.segusu_id into v_segcod_id, v_segusu_id from segcod_obtener(p_codigo) segcod;
  select * into v_segusu from seg_usuarios where id = v_segusu_id for update;
  v_primera := v_segusu.auth_id is null;
  if v_primera then
    select case when count(*) = 1 then max(gldper.id) else max(gldper.id) filter (where gldper.id = p_gldper_id) end
    into v_gldper_id
    from gld_personajes gldper
    where gldper.gldmie_id = v_segusu.gldmie_id
      and gldper.situacion = 'ACTIVO';
    if v_gldper_id is null then
      raise exception 'Elegí cuál es tu main.';
    end if;
    v_usuario := upper(btrim(p_usuario));
    perform segusu_usuario_vld(v_usuario);
  else
    v_usuario := v_segusu.usuario;
  end if;
  perform segcre_clave_vld(v_usuario, p_nueva);
  perform set_config('app.usuario', v_usuario, true);
  update seg_codigos set situacion = 'INACTIVO' where id = v_segcod_id and situacion = 'ACTIVO';
  if not found then
    raise exception 'El código no es válido o ya venció.';
  end if;
  if v_primera then
    perform gldper_hacer_principal(v_gldper_id);
  end if;
  update seg_usuarios
  set usuario = v_usuario, intentos_fallidos = 0, bloqueado_hasta = null
  where id = v_segusu.id;
  perform segcre_guardar(v_segusu.id, p_nueva);
  perform segusu_olvidar_dispositivos(v_segusu.id);
  perform segaud_registrar(case when v_primera then 'PRIMER_INGRESO' else 'CLAVE_RESTABLECIDA' end, v_segusu.gldmie_id);
  -- Solo la primera vez: si después el GM le cambia el rango, queda ese.
  if v_primera and segpar_es_beta() then
    perform segusu_sumar_a_beta(v_segusu.gldmie_id);
  end if;
  return v_usuario;
exception
  when unique_violation then
    raise exception 'Ese usuario ya es de otra persona. Probá con otro.';
end $$;

-- ------------------------------------------------------- Bloqueos y primer GM
create function app.segusu_bloquear(p_segusu_id bigint, p_bloquear boolean) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_cuenta_vld(p_segusu_id);
  if p_bloquear is null then
    raise exception 'Falta indicar si se bloquea o se habilita.';
  end if;
  if p_segusu_id = segusu_obtener_id() then
    raise exception 'No podés bloquear tu propia cuenta.';
  end if;
  update seg_usuarios
  set situacion = case when p_bloquear then 'INACTIVO' else 'ACTIVO' end,
      intentos_fallidos = 0,
      bloqueado_hasta = null
  where id = p_segusu_id;
  -- Supabase Auth tampoco la deja entrar ni renovar la sesión.
  update auth.users
  set banned_until = case when p_bloquear then now() + interval '100 years' end
  where id = (select segusu.auth_id from seg_usuarios segusu where segusu.id = p_segusu_id);
  if p_bloquear then
    perform segusu_olvidar_dispositivos(p_segusu_id);
  end if;
  perform segaud_registrar(case when p_bloquear then 'CUENTA_BLOQUEADA' else 'CUENTA_DESBLOQUEADA' end,
                           segusu_obtener_miembro(p_segusu_id));
end $$;

create function app.gldmie_hay_gm() returns boolean
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select exists (select 1 from gld_miembros gldmie where gldmie.rango = 'GM')
$$;

-- El código con el que se crea la primera cuenta, la del GM. Se pide desde el
-- editor SQL de Supabase, que es solo de quien administra el proyecto:
--   select app.instalacion_codigo();
create function app.instalacion_codigo() returns text
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_codigo text := segcod_inventar();
begin
  if gldmie_hay_gm() then
    raise exception 'La guild ya tiene GM.';
  end if;
  insert into instalacion (id, codigo_hash, vence_el) values (1, segcod_resumir(v_codigo), now() + interval '7 days')
  on conflict (id) do update set codigo_hash = excluded.codigo_hash, vence_el = excluded.vence_el;
  return segcod_mostrar(v_codigo);
end $$;

create function app.segusu_crear_gm(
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
  perform gldper_datos_vld(p_personaje, p_rol);
  delete from instalacion where id = 1 and codigo_hash = segcod_resumir(p_codigo) and vence_el > now();
  if not found then
    raise exception 'El código no es válido o ya venció.';
  end if;
  return segusu_crear_persona('GM', 'ACTIVO', p_usuario, p_clave, p_personaje, p_apellido, p_clase, p_rol);
end $$;

-- ------------------------------------------------------------- Vista previa
-- Mira la sesión real, no la vista previa: si no, el GM no podría salir.
create function app.segusu_ver_como(p_segusu_id bigint default null) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_sesion_id bigint := segusu_obtener_sesion();
begin
  if not exists (
       select 1
       from seg_usuarios segusu
       join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
       where segusu.id = v_sesion_id and gldmie.rango = 'GM')
     or (p_segusu_id is not null and not exists (
       select 1
       from seg_usuarios visto
       join gld_miembros gldmie_visto on gldmie_visto.id = visto.gldmie_id
       where visto.id = p_segusu_id and gldmie_visto.situacion = 'ACTIVO')) then
    raise exception 'La vista previa es solo del GM, y para miembros activos con usuario.';
  end if;
  update seg_usuarios set segusu_id = p_segusu_id where id = v_sesion_id;
end $$;

-- -------------------------------------------------------- Rangos y permisos
create function app.segusu_cambiar_rango(p_gldmie_id bigint, p_rango text) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie gld_miembros;
begin
  perform segusu_gm_vld();
  if p_rango is null or p_rango not in ('GM', 'OFFICER', 'RAIDER', 'PRUEBA', 'SOCIAL') then
    raise exception 'Elegí un rango de la lista.';
  end if;
  select * into v_gldmie from gld_miembros where id = p_gldmie_id for update;
  if not found then
    raise exception 'Esa persona no existe.';
  end if;
  if v_gldmie.rango = 'GM' and p_rango <> 'GM'
     and (select count(*) from gld_miembros gldmie where gldmie.rango = 'GM' and gldmie.situacion = 'ACTIVO') < 2 then
    raise exception 'Tiene que quedar al menos un GM.';
  end if;
  update gld_miembros set rango = p_rango, rango_previo = null where id = p_gldmie_id;
  if p_rango = 'OFFICER' and (v_gldmie.rango <> 'OFFICER' or v_gldmie.rango_previo is not null) then
    perform segpus_dar_iniciales(p_gldmie_id);
  elsif p_rango <> 'OFFICER' then
    update seg_permisos_usuarios set situacion = 'INACTIVO'
    where situacion = 'ACTIVO'
      and segusu_id in (select segusu.id from seg_usuarios segusu where segusu.gldmie_id = p_gldmie_id);
  end if;
  perform segaud_registrar('RANGO', p_gldmie_id, v_gldmie.rango || ' a ' || p_rango);
end $$;

-- Al abrirla, todos los que ya entraron pasan a officer. Al terminarla, cada uno
-- vuelve al rango que tenía.
create function app.segpar_cambiar_beta(p_abrir boolean) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_gm_vld();
  if p_abrir is null then
    raise exception 'Falta indicar si la beta se abre o se termina.';
  end if;
  update seg_parametros set valor = case when p_abrir then 1 else 0 end where codigo = 'BETA_ABIERTA';
  perform segaud_registrar(case when p_abrir then 'BETA_ABIERTA' else 'BETA_TERMINADA' end);
  if p_abrir then
    perform segusu_sumar_a_beta(segusu.gldmie_id)
    from seg_usuarios segusu
    where segusu.situacion = 'ACTIVO' and segusu.auth_id is not null;
  else
    update gld_miembros set rango = rango_previo, rango_previo = null where rango_previo is not null;
    -- Un permiso sin el rango no sirve de nada, pero volvería con él.
    update seg_permisos_usuarios set situacion = 'INACTIVO'
    where situacion = 'ACTIVO'
      and segusu_id in (
        select segusu.id
        from seg_usuarios segusu
        join gld_miembros gldmie on gldmie.id = segusu.gldmie_id
        where gldmie.rango not in ('GM', 'OFFICER'));
  end if;
end $$;

create function app.segpus_dar(p_segusu_id bigint, p_codigo text) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_gldmie_id bigint;
  v_segper_id bigint;
begin
  perform segusu_gm_vld();
  v_gldmie_id := segusu_obtener_miembro(p_segusu_id);
  if (select gldmie.rango from gld_miembros gldmie where gldmie.id = v_gldmie_id) <> 'OFFICER' then
    raise exception 'Los permisos se dan solo a officers.';
  end if;
  v_segper_id := segper_obtener_id(p_codigo);
  if not exists (
       select 1 from seg_permisos_usuarios segpus
       where segpus.segusu_id = p_segusu_id and segpus.segper_id = v_segper_id and segpus.situacion = 'ACTIVO') then
    perform segpus_activar(p_segusu_id, v_segper_id);
    perform segaud_registrar('PERMISO_DADO', v_gldmie_id, p_codigo);
  end if;
end $$;

create function app.segpus_quitar(p_segusu_id bigint, p_codigo text) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_gm_vld();
  update seg_permisos_usuarios set situacion = 'INACTIVO'
  where segusu_id = p_segusu_id
    and segper_id = segper_obtener_id(p_codigo)
    and situacion = 'ACTIVO';
  if found then
    perform segaud_registrar('PERMISO_QUITADO', segusu_obtener_miembro(p_segusu_id), p_codigo);
  end if;
end $$;
