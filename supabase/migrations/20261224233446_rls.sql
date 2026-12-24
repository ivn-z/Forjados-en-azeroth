-- =============================================================================
-- Forjados en Azeroth: RLS, la segunda barrera
-- =============================================================================
-- La web no lee ni escribe tablas: llama a las funciones de la API. Estas reglas son
-- por si alguien le habla directo a la base con la clave pública:
--   sin sesión       no ve nada
--   con sesión       ve lo mismo que ve en la app, y solo leyendo
--   escribir         nadie, nunca: no hay ni una regla que lo permita
-- Cuentas, códigos, permisos, auditoría, notas, parámetros e integraciones no tienen
-- ninguna regla ni ningún permiso: por acá no existen.
-- =============================================================================

grant execute on function app.segusu_esta_activo, app.segusu_obtener_gldmie_id, app.segper_puede to authenticated;

-- Las columnas que quedan afuera (el comentario para los officers, el motivo de una
-- baja, el mensaje de ingreso) las muestra la app a quien corresponde.
grant select on public.gld_clases, public.gld_raids, public.gld_items, public.gld_guias, public.gld_eventos,
  public.gld_eventos_cores, public.gld_personajes, public.gld_grupos, public.gld_avisos, public.gld_asistencias,
  public.gld_loots, public.gld_banco_stocks, public.gld_banco_pedidos, public.gld_banco_movimientos to authenticated;
grant select (id, nombre, rango, situacion, fecha_alta) on public.gld_miembros to authenticated;
grant select (id, gldeve_id, gldper_id, respuesta, situacion) on public.gld_respuestas to authenticated;

-- ---------------------------------------------- Lo que ve cualquier miembro activo
create policy ver_miembros on public.gld_clases for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_raids for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_items for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_guias for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_eventos for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_eventos_cores for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_banco_movimientos for select to authenticated
  using ((select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_miembros for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo()));
create policy ver_miembros on public.gld_personajes for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo()));

-- -------------------------------------------------------- Lo que depende de quién mira
-- Todos ven quiénes van. Quién duda o no va, él mismo y quien arma los grupos.
create policy ver_anotados on public.gld_respuestas for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo())
         and (respuesta in ('VOY', 'TARDE')
              or (select app.segper_puede('GRUPOS'))
              or gldper_id in (select gldper.id from public.gld_personajes gldper
                               where gldper.gldmie_id = (select app.segusu_obtener_gldmie_id()))));

-- El borrador lo ve solo quien arma los grupos.
create policy ver_grupos on public.gld_grupos for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo())
         and (version = 'PUBLICADO' or (select app.segper_puede('GRUPOS'))));

create policy ver_los_mios on public.gld_avisos for select to authenticated
  using (gldmie_id = (select app.segusu_obtener_gldmie_id()));

-- Las faltas de otro las ve solo quien toma asistencia.
create policy ver_asistencia on public.gld_asistencias for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo())
         and ((select app.segper_puede('ASISTENCIA'))
              or exists (select 1 from public.gld_eventos gldeve
                         where gldeve.id = gldeve_id and gldeve.estado = 'CERRADO')
                 and (estado <> 'AUSENTE'
                      or gldper_id in (select gldper.id from public.gld_personajes gldper
                                       where gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())))));

create policy ver_loot on public.gld_loots for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo())
         and ((select app.segper_puede('ASISTENCIA'))
              or exists (select 1 from public.gld_eventos gldeve
                         where gldeve.id = gldeve_id and gldeve.estado = 'CERRADO')));

-- Lo que está en cero lo ve solo quien maneja el banco.
create policy ver_banco on public.gld_banco_stocks for select to authenticated
  using (situacion = 'ACTIVO' and (select app.segusu_esta_activo())
         and (cantidad > 0 or (select app.segper_puede('BANCO'))));

create policy ver_pedidos on public.gld_banco_pedidos for select to authenticated
  using (gldmie_id = (select app.segusu_obtener_gldmie_id()) or (select app.segper_puede('BANCO')));
