-- =============================================================================
-- Forjados en Azeroth: qué respuestas del banco ya vio cada uno
-- =============================================================================
-- Cuando un officer entrega o rechaza un pedido, quien lo hizo lo ve en su inicio
-- hasta que avisa que ya lo vio.
-- =============================================================================

alter table public.gld_banco_pedidos add column visto_el timestamptz;
comment on column public.gld_banco_pedidos.visto_el is 'Cuándo vio la respuesta quien hizo el pedido. Vacío: no la vio, o todavía no hay.';

create or replace view app.gldbpe_solicitudes_v as
select gldbpe.id,
       gldbpe.gldmie_id,
       gldmie.nombre as miembro,
       gldbpe.gldite_id,
       gldite.nombre as item,
       coalesce(gldite.nombre_en, gldite.nombre) as item_en,
       gldite.id_juego,
       gldite.calidad,
       gldite.icono_url,
       gldbpe.cantidad,
       gldbpe.entregado,
       gldbpe.estado,
       gldbpe.motivo,
       gldbpe.date_created as pedido_el,
       gldbpe.resuelto_el,
       officer.nombre as resuelto_por,
       coalesce(gldbst.cantidad, 0) as en_stock,
       gldbpe.visto_el
from public.gld_banco_pedidos gldbpe
join public.gld_miembros gldmie on gldmie.id = gldbpe.gldmie_id
join public.gld_items gldite on gldite.id = gldbpe.gldite_id
left join public.gld_banco_stocks gldbst on gldbst.gldite_id = gldbpe.gldite_id and gldbst.situacion = 'ACTIVO'
left join public.seg_usuarios segusu on segusu.id = gldbpe.segusu_id
left join public.gld_miembros officer on officer.id = segusu.gldmie_id
where gldbpe.situacion = 'ACTIVO'
  and (gldbpe.gldmie_id = (select app.segusu_obtener_gldmie_id()) or (select app.segper_puede('BANCO')));

-- Los pedidos de quien mira que todavía le importan: los que ya le contestaron y no
-- vio, que son la novedad, y después los que esperan.
create function app.gldbpe_listar_mios() returns jsonb
language sql stable security definer set search_path = app, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(
           gldbpe_resumir(mio.id) || jsonb_build_object('cantidad', mio.cantidad, 'motivo', mio.motivo, 'resuelto_por', mio.resuelto_por)
           order by mio.estado = 'PENDIENTE', mio.resuelto_el desc, mio.id desc), '[]')
  from gldbpe_solicitudes_v mio
  where mio.gldmie_id = (select segusu_obtener_gldmie_id())
    and (mio.estado = 'PENDIENTE' or (mio.estado in ('ENTREGADO', 'RECHAZADO') and mio.visto_el is null))
$$;

-- Ya vio la respuesta de un pedido suyo o, sin decir cuál, la de todos.
create function app.gldbpe_marcar_vistos(p_gldbpe_id bigint) returns void
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
begin
  perform segusu_sesion_vld();
  update gld_banco_pedidos set visto_el = now()
  where gldmie_id = (select segusu_obtener_gldmie_id())
    and (p_gldbpe_id is null or id = p_gldbpe_id)
    and estado in ('ENTREGADO', 'RECHAZADO')
    and visto_el is null;
end $$;

create function public.pedidos_vistos(p_pedido bigint default null) returns void
language sql volatile set search_path = '' as $$ select app.gldbpe_marcar_vistos(p_pedido) $$;

-- La web que está publicada sigue pidiendo lo de antes: por ahora se le suma esto, y
-- lo que sobra se saca en la migración que sigue, cuando ya no lo use nadie.
create or replace function public.pagina_inicio(p_guias bigint[] default null) returns jsonb
language sql stable set search_path = '' as $$
  select app.pagina_inicio(p_guias) || jsonb_build_object('mios', app.gldbpe_listar_mios())
$$;

revoke all on function app.gldbpe_listar_mios, app.gldbpe_marcar_vistos, public.pedidos_vistos from public, anon, authenticated;
grant execute on function public.pedidos_vistos, app.gldbpe_marcar_vistos, app.gldbpe_listar_mios to authenticated;
