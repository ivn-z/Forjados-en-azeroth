-- =============================================================================
-- Forjados en Azeroth: la API, lo único que la web puede llamar
-- =============================================================================
-- Cada función de acá es una puerta: no decide nada, le pasa el pedido a la regla que
-- está en el esquema app y que controla sesión, permisos y datos. Para sumar una, se
-- escribe la regla en app, se le pone la puerta acá y se le da el permiso abajo.
-- =============================================================================

-- ----------------------------------------------------------- Antes de entrar
create function public.ingreso_info() returns jsonb
language sql stable set search_path = '' as $$ select app.ingreso_info() $$;
create function public.ingresar(p_usuario text, p_clave text) returns text
language sql volatile set search_path = '' as $$ select app.segusu_autenticar(p_usuario, p_clave) $$;
create function public.registrar(
  p_usuario text, p_clave text, p_personaje text, p_apellido text, p_clase text,
  p_rol text, p_mensaje text default null, p_discord text default null) returns void
language sql volatile set search_path = '' as $$
  select app.segusu_registrar(p_usuario, p_clave, p_personaje, p_apellido, p_clase, p_rol, p_mensaje, p_discord)
$$;
create function public.codigo_abrir(p_codigo text) returns jsonb
language sql stable set search_path = '' as $$ select app.segcod_abrir(p_codigo) $$;
create function public.codigo_usar(
  p_codigo text, p_nueva text, p_personaje bigint default null, p_usuario text default null) returns text
language sql volatile set search_path = '' as $$ select app.segcod_usar(p_codigo, p_nueva, p_personaje, p_usuario) $$;
create function public.crear_gm(
  p_codigo text, p_usuario text, p_clave text, p_personaje text,
  p_apellido text, p_clase text, p_rol text) returns void
language sql volatile set search_path = '' as $$
  select app.segusu_crear_gm(p_codigo, p_usuario, p_clave, p_personaje, p_apellido, p_clase, p_rol)
$$;

-- -------------------------------------------------- Los datos de cada página
create function public.sesion() returns jsonb
language sql stable set search_path = '' as $$ select app.sesion() $$;
create function public.pagina_raid(p_evento bigint default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_raid(p_evento) $$;
create function public.pagina_grupos(p_evento bigint default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_grupos(p_evento) $$;
create function public.pagina_reservas() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_reservas() $$;
create function public.pagina_asistencia(p_evento bigint default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_asistencia(p_evento) $$;
create function public.pagina_banco() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_banco() $$;
create function public.pagina_pedidos(p_todos boolean default false) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_pedidos(p_todos) $$;
create function public.pagina_movimientos(p_buscar text default null, p_antes bigint default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_movimientos(p_buscar, p_antes) $$;
create function public.pagina_actualizar() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_actualizar() $$;
create function public.pagina_miembros() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_miembros() $$;
create function public.pagina_altas() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_altas() $$;
create function public.pagina_historial(p_miembro bigint default null) returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_historial(p_miembro) $$;
create function public.pagina_guias() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_guias() $$;
create function public.pagina_cuenta() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_cuenta() $$;
create function public.pagina_cuentas() returns jsonb
language sql stable set search_path = '' as $$ select app.pagina_cuentas() $$;
create function public.notas_ver(p_miembro bigint) returns jsonb
language sql stable set search_path = '' as $$ select app.notas_ver(p_miembro) $$;
create function public.items_buscar(p_texto text default null) returns jsonb
language sql stable set search_path = '' as $$ select app.gldite_buscar(p_texto) $$;
create function public.items_reconocer(p_lista jsonb) returns jsonb
language sql stable set search_path = '' as $$ select app.gldite_reconocer(p_lista) $$;

-- ------------------------------------------------------------ Raids y grupos
create function public.raid_abrir(p_raid bigint, p_inicio timestamptz, p_cores integer default 1) returns bigint
language sql volatile set search_path = '' as $$ select app.gldeve_abrir(p_raid, p_inicio, p_cores) $$;
create function public.raid_cancelar(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldeve_cancelar(p_evento) $$;
create function public.raid_cerrar(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldeve_cerrar(p_evento) $$;
create function public.raid_responder(
  p_evento bigint, p_respuesta text, p_comentario text default null, p_personaje bigint default null) returns void
language sql volatile set search_path = '' as $$
  select app.gldres_anotarse(p_evento, p_respuesta, p_comentario, p_personaje)
$$;
create function public.raid_anotar_a(p_evento bigint, p_personaje bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldres_anotar_a(p_evento, p_personaje) $$;
create function public.raid_sumar_externo(p_evento bigint, p_nombre text, p_clase text, p_rol text) returns void
language sql volatile set search_path = '' as $$
  select app.gldper_sumar_externo(p_evento, p_nombre, p_clase, p_rol)
$$;
create function public.aviso_leer(p_aviso bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldavi_marcar_leido(p_aviso) $$;
create function public.reservas_guardar(p_core bigint, p_url text) returns void
language sql volatile set search_path = '' as $$ select app.gldeco_guardar_reservas(p_core, p_url) $$;
create function public.grupos_mover(
  p_evento bigint, p_personaje bigint, p_grupo integer default null, p_posicion integer default null) returns void
language sql volatile set search_path = '' as $$
  select app.gldgru_mover(p_evento, p_personaje, p_grupo, p_posicion)
$$;
create function public.grupos_vaciar(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldgru_vaciar(p_evento) $$;
create function public.grupos_deshacer(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldgru_deshacer_vaciado(p_evento) $$;
create function public.grupos_publicar(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldgru_publicar(p_evento) $$;
create function public.grupos_descartar(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldgru_descartar_cambios(p_evento) $$;
create function public.grupos_mensaje(p_evento bigint) returns text
language sql volatile set search_path = '' as $$ select app.gldgru_obtener_mensaje(p_evento) $$;
create function public.grupos_enviar(p_evento bigint) returns integer
language sql volatile set search_path = '' as $$ select app.gldgru_enviar(p_evento) $$;
create function public.discord_publicar(p_mensaje text) returns text
language sql volatile set search_path = '' as $$ select app.gldint_publicar(p_mensaje) $$;
create function public.discord_conectar(p_url text) returns void
language sql volatile set search_path = '' as $$ select app.gldint_conectar(p_url) $$;

-- --------------------------------------------------------- Asistencia y loot
create function public.asistencia_tomar(p_evento bigint, p_personaje bigint, p_estado text) returns void
language sql volatile set search_path = '' as $$ select app.gldasi_tomar(p_evento, p_personaje, p_estado) $$;
create function public.asistencia_completar(p_evento bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldasi_completar_ausentes(p_evento) $$;
create function public.asistencia_importar(p_evento bigint, p_nombres text) returns jsonb
language sql volatile set search_path = '' as $$
  select to_jsonb(resultado) from app.gldasi_importar(p_evento, p_nombres) resultado
$$;
create function public.loot_cargar(
  p_evento bigint, p_personaje bigint, p_item text, p_calidad text default 'EPICO', p_jefe text default null,
  p_id_juego integer default null, p_icono text default null, p_ingles text default null) returns void
language sql volatile set search_path = '' as $$
  select app.gldloo_cargar(p_evento, p_personaje, p_item, p_calidad, p_jefe, p_id_juego, p_icono, p_ingles)
$$;
create function public.loot_anular(p_loot bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldloo_anular(p_loot) $$;
create function public.resultado_guardar(
  p_evento bigint, p_core integer, p_jefes_muertos numeric, p_log text default null) returns void
language sql volatile set search_path = '' as $$
  select app.gldeco_guardar_resultado(p_evento, p_core, p_jefes_muertos, p_log)
$$;

-- --------------------------------------------------------------------- Banco
create function public.banco_pedir(p_item bigint, p_cantidad numeric) returns void
language sql volatile set search_path = '' as $$ select app.gldbpe_pedir(p_item, p_cantidad) $$;
create function public.banco_cancelar(p_pedido bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldbpe_cancelar(p_pedido) $$;
create function public.banco_entregar(p_pedido bigint, p_cantidad numeric default null) returns void
language sql volatile set search_path = '' as $$ select app.gldbpe_entregar(p_pedido, p_cantidad) $$;
create function public.banco_rechazar(p_pedido bigint, p_motivo text default null) returns void
language sql volatile set search_path = '' as $$ select app.gldbpe_rechazar(p_pedido, p_motivo) $$;
create function public.banco_actualizar(p_cambios jsonb, p_miembro bigint default null) returns integer
language sql volatile set search_path = '' as $$ select app.gldbst_actualizar(p_cambios, p_miembro) $$;

-- ----------------------------------------------------- Miembros y personajes
create function public.ingreso_aceptar(p_miembro bigint, p_rango text default 'PRUEBA') returns void
language sql volatile set search_path = '' as $$ select app.gldmie_aceptar_ingreso(p_miembro, p_rango) $$;
create function public.ingreso_rechazar(p_miembro bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldmie_rechazar_ingreso(p_miembro) $$;
create function public.miembro_invitar(
  p_personajes jsonb, p_rango text default 'RAIDER', p_miembro bigint default null) returns jsonb
language sql volatile set search_path = '' as $$
  select to_jsonb(invitacion) from app.gldmie_invitar(p_personajes, p_rango, p_miembro) invitacion
$$;
create function public.miembro_dar_baja(p_miembro bigint, p_motivo text default null) returns void
language sql volatile set search_path = '' as $$ select app.gldmie_dar_baja(p_miembro, p_motivo) $$;
create function public.miembro_reincorporar(p_miembro bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldmie_reincorporar(p_miembro) $$;
create function public.nota_guardar(p_miembro bigint, p_texto text) returns void
language sql volatile set search_path = '' as $$ select app.gldnot_anotar(p_miembro, p_texto) $$;
create function public.personaje_agregar(p_nombre text, p_apellido text, p_clase text, p_rol text) returns void
language sql volatile set search_path = '' as $$ select app.gldper_agregar(p_nombre, p_apellido, p_clase, p_rol) $$;
create function public.personaje_corregir(
  p_personaje bigint, p_nombre text, p_apellido text, p_clase text, p_rol text) returns void
language sql volatile set search_path = '' as $$
  select app.gldper_corregir(p_personaje, p_nombre, p_apellido, p_clase, p_rol)
$$;
create function public.personaje_elegir(p_personaje bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldper_elegir_principal(p_personaje) $$;
create function public.personaje_quitar(p_personaje bigint) returns void
language sql volatile set search_path = '' as $$ select app.gldper_quitar(p_personaje) $$;

-- -------------------------------------------------------- Cuentas y permisos
create function public.clave_cambiar(p_actual text, p_nueva text) returns text
language sql volatile set search_path = '' as $$ select app.segusu_cambiar_clave(p_actual, p_nueva) $$;
create function public.cuenta_codigo(p_cuenta bigint) returns jsonb
language sql volatile set search_path = '' as $$
  select to_jsonb(generado) from app.segcod_generar(p_cuenta) generado
$$;
create function public.cuenta_bloquear(p_cuenta bigint, p_bloquear boolean) returns void
language sql volatile set search_path = '' as $$ select app.segusu_bloquear(p_cuenta, p_bloquear) $$;
create function public.rango_cambiar(p_miembro bigint, p_rango text) returns void
language sql volatile set search_path = '' as $$ select app.segusu_cambiar_rango(p_miembro, p_rango) $$;
create function public.permiso_dar(p_cuenta bigint, p_codigo text) returns void
language sql volatile set search_path = '' as $$ select app.segpus_dar(p_cuenta, p_codigo) $$;
create function public.permiso_quitar(p_cuenta bigint, p_codigo text) returns void
language sql volatile set search_path = '' as $$ select app.segpus_quitar(p_cuenta, p_codigo) $$;
create function public.beta_cambiar(p_abrir boolean) returns void
language sql volatile set search_path = '' as $$ select app.segpar_cambiar_beta(p_abrir) $$;
create function public.ver_como(p_cuenta bigint default null) returns void
language sql volatile set search_path = '' as $$ select app.segusu_ver_como(p_cuenta) $$;

-- ----------------------------------------------------------------- Permisos
-- Cada puerta necesita dos permisos: el suyo y el de la regla que llama. Lo que no
-- figure acá no se puede llamar desde afuera.
revoke all on all functions in schema app from public, anon, authenticated;

grant execute on function
  public.ingreso_info, public.ingresar, public.registrar, public.codigo_abrir, public.codigo_usar, public.crear_gm
to anon, authenticated;
grant execute on function
  app.ingreso_info, app.segusu_autenticar, app.segusu_registrar, app.segcod_abrir, app.segcod_usar,
  app.segusu_crear_gm
to anon, authenticated;

grant execute on function
  public.sesion, public.pagina_raid, public.pagina_grupos, public.pagina_reservas, public.pagina_asistencia,
  public.pagina_banco, public.pagina_pedidos, public.pagina_movimientos, public.pagina_actualizar,
  public.pagina_miembros, public.pagina_altas, public.pagina_historial, public.pagina_guias, public.pagina_cuenta,
  public.pagina_cuentas, public.notas_ver, public.items_buscar, public.items_reconocer, public.raid_abrir,
  public.raid_cancelar, public.raid_cerrar, public.raid_responder, public.raid_anotar_a, public.raid_sumar_externo,
  public.aviso_leer, public.reservas_guardar, public.grupos_mover, public.grupos_vaciar, public.grupos_deshacer,
  public.grupos_publicar, public.grupos_descartar, public.grupos_mensaje, public.grupos_enviar,
  public.discord_publicar, public.discord_conectar, public.asistencia_tomar, public.asistencia_completar,
  public.asistencia_importar, public.loot_cargar, public.loot_anular, public.resultado_guardar, public.banco_pedir,
  public.banco_cancelar, public.banco_entregar, public.banco_rechazar, public.banco_actualizar,
  public.ingreso_aceptar, public.ingreso_rechazar, public.miembro_invitar, public.miembro_dar_baja,
  public.miembro_reincorporar, public.nota_guardar, public.personaje_agregar, public.personaje_corregir,
  public.personaje_elegir, public.personaje_quitar, public.clave_cambiar, public.cuenta_codigo,
  public.cuenta_bloquear, public.rango_cambiar, public.permiso_dar, public.permiso_quitar, public.beta_cambiar,
  public.ver_como
to authenticated;
grant execute on function
  app.sesion, app.pagina_raid, app.pagina_grupos, app.pagina_reservas, app.pagina_asistencia, app.pagina_banco,
  app.pagina_pedidos, app.pagina_movimientos, app.pagina_actualizar, app.pagina_miembros, app.pagina_altas,
  app.pagina_historial, app.pagina_guias, app.pagina_cuenta, app.pagina_cuentas, app.notas_ver, app.gldite_buscar,
  app.gldite_reconocer, app.gldeve_abrir, app.gldeve_cancelar, app.gldeve_cerrar, app.gldres_anotarse,
  app.gldres_anotar_a, app.gldper_sumar_externo, app.gldavi_marcar_leido, app.gldeco_guardar_reservas,
  app.gldgru_mover, app.gldgru_vaciar, app.gldgru_deshacer_vaciado, app.gldgru_publicar,
  app.gldgru_descartar_cambios, app.gldgru_obtener_mensaje, app.gldgru_enviar, app.gldint_publicar,
  app.gldint_conectar, app.gldasi_tomar, app.gldasi_completar_ausentes, app.gldasi_importar, app.gldloo_cargar,
  app.gldloo_anular, app.gldeco_guardar_resultado, app.gldbpe_pedir, app.gldbpe_cancelar, app.gldbpe_entregar,
  app.gldbpe_rechazar, app.gldbst_actualizar, app.gldmie_aceptar_ingreso, app.gldmie_rechazar_ingreso,
  app.gldmie_invitar, app.gldmie_dar_baja, app.gldmie_reincorporar, app.gldnot_anotar, app.gldper_agregar,
  app.gldper_corregir, app.gldper_elegir_principal, app.gldper_quitar, app.segusu_cambiar_clave,
  app.segcod_generar, app.segusu_bloquear, app.segusu_cambiar_rango, app.segpus_dar, app.segpus_quitar,
  app.segpar_cambiar_beta, app.segusu_ver_como
to authenticated;
