-- =============================================================================
-- Forjados en Azeroth: qué puede ver cada uno
-- =============================================================================
-- Las reglas de quién ve qué están acá, en un solo lugar. Las vistas no están
-- expuestas: las leen las funciones de cada página.
-- =============================================================================

-- Cada miembro con su personaje principal. Lo de las altas y bajas lo ve solo quien
-- tiene ese permiso.
create view app.gldmie_roster_v as
select gldmie.id,
       gldmie.nombre,
       gldmie.rango,
       gldmie.situacion,
       gldmie.fecha_alta,
       gldper.id as gldper_id,
       gldper.apellido,
       gldper.rol,
       gldcla.nombre as clase,
       (select string_agg(otro.nombre || ' (' || clase_otro.nombre || ')', ', ' order by otro.nombre)
        from public.gld_personajes otro
        join public.gld_clases clase_otro on clase_otro.id = otro.gldcla_id
        where otro.gldmie_id = gldmie.id
          and otro.es_principal = 'N'
          and otro.situacion = 'ACTIVO') as otros_personajes,
       case when (select app.segper_puede('MIEMBROS')) then gldmie.fecha_baja end as fecha_baja,
       case when (select app.segper_puede('MIEMBROS')) then gldmie.motivo_baja end as motivo_baja,
       case when (select app.segper_puede('MIEMBROS')) then gldmie.mensaje_ingreso end as mensaje_ingreso,
       case when (select app.segper_puede('MIEMBROS')) then gldmie.discord end as discord,
       case when (select app.segper_puede('MIEMBROS')) then exists (
              select 1 from public.seg_usuarios segusu
              where segusu.gldmie_id = gldmie.id and segusu.auth_id is not null) end as ya_entro
from public.gld_miembros gldmie
left join public.gld_personajes gldper on gldper.gldmie_id = gldmie.id and gldper.es_principal = 'S'
     and gldper.situacion = 'ACTIVO'
left join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
where gldmie.situacion = 'ACTIVO'
   or (gldmie.situacion <> 'ANULADO' and (select app.segper_puede('MIEMBROS')));

create view app.gldper_mios_v as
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
          and gldasi.estado <> 'AUSENTE') as raids
from public.gld_personajes gldper
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
where gldper.situacion = 'ACTIVO'
  and gldper.gldmie_id = (select app.segusu_obtener_gldmie_id());

-- Las raids abiertas, con lo que respondió quien mira y su lugar publicado.
create view app.gldeve_abiertos_v as
select gldeve.id,
       gldrai.nombre as raid,
       gldrai.escena,
       gldrai.icono_url,
       gldeve.inicio,
       gldeve.cores,
       gldrai.lugares * gldeve.cores as lugares,
       gldrai.tanques * gldeve.cores as tanques,
       gldrai.healers * gldeve.cores as healers,
       gldrai.dps * gldeve.cores as dps,
       gldeve.publicado_el,
       gldeve.enviado_el,
       (select count(*)
        from public.gld_respuestas gldres
        where gldres.gldeve_id = gldeve.id
          and gldres.situacion = 'ACTIVO'
          and gldres.respuesta in ('VOY', 'TARDE')) as anotados,
       exists (
         select 1
         from public.gld_grupos gldgru
         where gldgru.gldeve_id = gldeve.id
           and gldgru.version = 'BORRADOR'
           and gldgru.situacion = 'INACTIVO') as se_vacio,
       (select count(gldeco.softres_url)
        from public.gld_eventos_cores gldeco
        where gldeco.gldeve_id = gldeve.id and gldeco.situacion = 'ACTIVO') as reservas,
       (select max(gldeco.softres_url)
        from public.gld_eventos_cores gldeco
        where gldeco.gldeve_id = gldeve.id and gldeco.situacion = 'ACTIVO') as softres_url,
       (select app.gldgru_obtener_lugar(gldeve.id, max(gldgru.grupo))
        from public.gld_grupos gldgru
        join public.gld_personajes gldper on gldper.id = gldgru.gldper_id
        where gldgru.gldeve_id = gldeve.id
          and gldgru.version = 'PUBLICADO'
          and gldgru.situacion = 'ACTIVO'
          and gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())) as mi_lugar,
       mia.respuesta as mi_respuesta,
       mia.comentario as mi_comentario,
       mia.gldper_id as mi_gldper_id,
       mia.nombre as mi_personaje,
       mia.clase as mi_clase,
       mia.rol as mi_rol
from public.gld_eventos gldeve
join public.gld_raids gldrai on gldrai.id = gldeve.gldrai_id
left join (
  select gldres.gldeve_id, gldres.respuesta, gldres.comentario, gldres.gldper_id, gldper.nombre, gldper.rol,
         gldcla.nombre as clase
  from public.gld_respuestas gldres
  join public.gld_personajes gldper on gldper.id = gldres.gldper_id
  join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
  where gldres.situacion = 'ACTIVO'
    and gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())) mia on mia.gldeve_id = gldeve.id
where gldeve.estado = 'ABIERTO';

-- Todos ven quiénes van. Quién duda, quién falta y los comentarios, solo los officers.
-- De cada persona, el personaje con el que respondió; si no respondió, el principal.
create view app.gldres_anotados_v as
select gldeve.id as gldeve_id,
       gldper.id as gldper_id,
       gldper.gldmie_id,
       gldper.nombre,
       gldper.rol,
       gldcla.nombre as clase,
       coalesce(gldres.respuesta, 'SIN') as respuesta,
       case when (select app.segper_puede('GRUPOS')) then gldres.comentario end as comentario,
       (select app.segper_puede('GRUPOS'))
         and coalesce(gldres.respuesta in ('VOY', 'TARDE'), false)
         and not exists (
           select 1
           from public.gld_grupos gldgru
           where gldgru.gldeve_id = gldeve.id
             and gldgru.version = 'BORRADOR'
             and gldgru.situacion = 'ACTIVO'
             and gldgru.gldper_id = gldper.id) as sin_grupo
from public.gld_eventos gldeve
join public.gld_personajes gldper on gldper.situacion = 'ACTIVO'
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
left join public.gld_miembros gldmie on gldmie.id = gldper.gldmie_id
left join public.gld_respuestas gldres on gldres.gldeve_id = gldeve.id and gldres.gldper_id = gldper.id
     and gldres.situacion = 'ACTIVO'
where gldeve.estado = 'ABIERTO'
  and (gldres.id is not null
       or (gldper.es_principal = 'S' and not exists (
         select 1
         from public.gld_respuestas otra
         join public.gld_personajes otro on otro.id = otra.gldper_id
         where otra.gldeve_id = gldeve.id
           and otra.situacion = 'ACTIVO'
           and otro.gldmie_id = gldper.gldmie_id)))
  and ((gldmie.situacion = 'ACTIVO' and (gldmie.rango <> 'SOCIAL' or gldres.respuesta is not null))
       or (gldper.gldmie_id is null and gldres.respuesta is not null))
  and (gldres.respuesta in ('VOY', 'TARDE')
       or gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())
       or (select app.segper_puede('GRUPOS')));

-- Los grupos publicados los ven todos; el borrador, solo quien los arma.
create view app.gldgru_armado_v as
select gldgru.id,
       gldgru.gldeve_id,
       gldgru.version,
       gldgru.grupo,
       gldgru.posicion,
       app.gldgru_obtener_lugar(gldgru.gldeve_id, gldgru.grupo) as lugar,
       gldgru.gldper_id,
       gldper.nombre,
       gldper.rol,
       gldcla.nombre as clase,
       gldres.respuesta,
       case when (select app.segper_puede('GRUPOS')) then gldres.comentario end as comentario,
       coalesce(gldper.gldmie_id = (select app.segusu_obtener_gldmie_id()), false) as soy_yo
from public.gld_grupos gldgru
join public.gld_personajes gldper on gldper.id = gldgru.gldper_id
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
left join public.gld_respuestas gldres on gldres.gldeve_id = gldgru.gldeve_id and gldres.gldper_id = gldgru.gldper_id
     and gldres.situacion = 'ACTIVO'
where gldgru.situacion = 'ACTIVO'
  and (gldgru.version = 'PUBLICADO' or (select app.segper_puede('GRUPOS')));

create view app.gldavi_pendientes_v as
select gldavi.id,
       gldavi.gldeve_id,
       gldrai.nombre as raid,
       gldeve.inicio,
       case
         when gldavi.tipo = 'CANCELADA' then 'Se canceló la raid.'
         when gldavi.grupo is not null and gldavi.grupo_anterior is not null then
           'Cambió tu lugar: pasaste del ' || app.gldgru_obtener_lugar(gldavi.gldeve_id, gldavi.grupo_anterior)
           || ' al ' || app.gldgru_obtener_lugar(gldavi.gldeve_id, gldavi.grupo) || '.'
         when gldavi.grupo is not null then
           'Estás en el ' || app.gldgru_obtener_lugar(gldavi.gldeve_id, gldavi.grupo) || '.'
         when gldavi.grupo_anterior is not null then
           'Ya no tenés lugar en los grupos. Antes estabas en el '
           || app.gldgru_obtener_lugar(gldavi.gldeve_id, gldavi.grupo_anterior) || '.'
         else 'Por ahora quedaste en banca.'
       end as texto
from public.gld_avisos gldavi
join public.gld_eventos gldeve on gldeve.id = gldavi.gldeve_id
join public.gld_raids gldrai on gldrai.id = gldeve.gldrai_id
where gldavi.situacion = 'ACTIVO'
  and gldavi.leido_el is null
  and gldavi.gldmie_id = (select app.segusu_obtener_gldmie_id());

create view app.gldeco_reservas_v as
select gldeco.id,
       gldeco.gldeve_id,
       gldeco.core,
       gldrai.nombre || case when gldeve.cores > 1 then ', core ' || chr(64 + gldeco.core) else '' end as nombre,
       gldeve.inicio,
       gldrai.icono_url,
       gldeco.softres_url
from public.gld_eventos_cores gldeco
join public.gld_eventos gldeve on gldeve.id = gldeco.gldeve_id and gldeve.estado = 'ABIERTO'
join public.gld_raids gldrai on gldrai.id = gldeve.gldrai_id
where gldeco.situacion = 'ACTIVO';

-- ---------------------------------------------------- Asistencia e historial
create view app.gldasi_planilla_v as
select gldeve.id as gldeve_id,
       gldper.id as gldper_id,
       gldper.nombre,
       gldper.rol,
       gldcla.nombre as clase,
       gldgru.grupo,
       gldres.respuesta,
       gldasi.estado
from public.gld_eventos gldeve
join public.gld_personajes gldper on gldper.situacion = 'ACTIVO'
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
left join public.gld_miembros gldmie on gldmie.id = gldper.gldmie_id
left join public.gld_respuestas gldres on gldres.gldeve_id = gldeve.id and gldres.gldper_id = gldper.id
     and gldres.situacion = 'ACTIVO' and gldres.respuesta in ('VOY', 'TARDE')
left join public.gld_grupos gldgru on gldgru.gldeve_id = gldeve.id and gldgru.gldper_id = gldper.id
     and gldgru.version = 'PUBLICADO' and gldgru.situacion = 'ACTIVO'
left join public.gld_asistencias gldasi on gldasi.gldeve_id = gldeve.id and gldasi.gldper_id = gldper.id
     and gldasi.situacion = 'ACTIVO'
where gldeve.estado <> 'CANCELADO'
  and (gldasi.id is not null
       or gldres.id is not null
       or gldgru.id is not null
       or (gldeve.estado = 'ABIERTO' and gldper.es_principal = 'S' and gldmie.situacion = 'ACTIVO'
           and gldmie.rango <> 'SOCIAL'
           and not exists (
             select 1
             from public.gld_respuestas otra
             join public.gld_personajes otro on otro.id = otra.gldper_id
             where otra.gldeve_id = gldeve.id
               and otra.situacion = 'ACTIVO'
               and otra.respuesta in ('VOY', 'TARDE')
               and otro.gldmie_id = gldper.gldmie_id)))
  and (select app.segper_puede('ASISTENCIA'));

create view app.gldloo_ganado_v as
select gldloo.id,
       gldper.gldmie_id,
       gldper.nombre as personaje,
       gldcla.nombre as clase,
       gldeve.inicio,
       gldrai.nombre as raid,
       gldloo.jefe,
       gldite.id_juego,
       gldite.nombre as item,
       coalesce(gldite.nombre_en, gldite.nombre) as item_en,
       gldite.calidad,
       gldite.icono_url
from public.gld_loots gldloo
join public.gld_personajes gldper on gldper.id = gldloo.gldper_id
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
join public.gld_items gldite on gldite.id = gldloo.gldite_id
join public.gld_eventos gldeve on gldeve.id = gldloo.gldeve_id
join public.gld_raids gldrai on gldrai.id = gldeve.gldrai_id
where gldloo.situacion = 'ACTIVO'
  and gldeve.estado = 'CERRADO';

-- Las faltas de otro las ve solo quien toma asistencia.
create view app.gldasi_historial_v as
select gldper.gldmie_id,
       gldper.nombre as personaje,
       gldeve.id as gldeve_id,
       gldeve.inicio,
       gldrai.nombre as raid,
       gldrai.icono_url,
       gldcla.nombre as clase,
       gldasi.core,
       gldeco.jefes_muertos,
       gldrai.jefes,
       gldasi.estado,
       gldeco.log_url
from public.gld_asistencias gldasi
join public.gld_personajes gldper on gldper.id = gldasi.gldper_id
join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
join public.gld_eventos gldeve on gldeve.id = gldasi.gldeve_id
join public.gld_raids gldrai on gldrai.id = gldeve.gldrai_id
left join public.gld_eventos_cores gldeco on gldeco.gldeve_id = gldasi.gldeve_id and gldeco.core = gldasi.core
where gldeve.estado = 'CERRADO'
  and gldasi.situacion = 'ACTIVO'
  and (gldasi.estado <> 'AUSENTE'
       or gldper.gldmie_id = (select app.segusu_obtener_gldmie_id())
       or (select app.segper_puede('ASISTENCIA')));

create view app.gldasi_porcentajes_v as
select gldper.gldmie_id,
       count(*) as raids,
       count(*) filter (where gldasi.estado <> 'AUSENTE') as asistidas,
       round(100.0 * count(*) filter (where gldasi.estado <> 'AUSENTE') / count(*))::integer as porcentaje
from public.gld_asistencias gldasi
join public.gld_personajes gldper on gldper.id = gldasi.gldper_id
join public.gld_eventos gldeve on gldeve.id = gldasi.gldeve_id
where gldeve.estado = 'CERRADO'
  and gldasi.situacion = 'ACTIVO'
  and gldper.gldmie_id is not null
  and (gldper.gldmie_id = (select app.segusu_obtener_gldmie_id()) or (select app.segper_puede('ASISTENCIA')))
group by gldper.gldmie_id;

create view app.gldnot_privadas_v as
select gldnot.id, gldnot.gldmie_id, gldnot.texto, gldnot.date_created as fecha, gldnot.created_by as autor
from public.gld_notas gldnot
where gldnot.situacion = 'ACTIVO'
  and (select app.segper_puede('NOTAS'));

-- --------------------------------------------------------------------- Banco
-- Lo que está en cero lo ve solo quien maneja el banco.
create view app.gldbst_items_v as
select gldbst.gldite_id,
       gldite.id_juego,
       gldite.nombre,
       coalesce(gldite.nombre_en, gldite.nombre) as nombre_en,
       gldite.calidad,
       gldite.tipo,
       gldite.icono_url,
       gldbst.cantidad
from public.gld_banco_stocks gldbst
join public.gld_items gldite on gldite.id = gldbst.gldite_id
where gldbst.situacion = 'ACTIVO'
  and (gldbst.cantidad > 0 or (select app.segper_puede('BANCO')));

create view app.gldbpe_solicitudes_v as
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
       coalesce(gldbst.cantidad, 0) as en_stock
from public.gld_banco_pedidos gldbpe
join public.gld_miembros gldmie on gldmie.id = gldbpe.gldmie_id
join public.gld_items gldite on gldite.id = gldbpe.gldite_id
left join public.gld_banco_stocks gldbst on gldbst.gldite_id = gldbpe.gldite_id and gldbst.situacion = 'ACTIVO'
left join public.seg_usuarios segusu on segusu.id = gldbpe.segusu_id
left join public.gld_miembros officer on officer.id = segusu.gldmie_id
where gldbpe.situacion = 'ACTIVO'
  and (gldbpe.gldmie_id = (select app.segusu_obtener_gldmie_id()) or (select app.segper_puede('BANCO')));

create view app.gldbmo_registro_v as
select gldbmo.id,
       gldbmo.date_created as fecha,
       gldmie.nombre as miembro,
       gldbmo.tipo,
       gldite.nombre as item,
       coalesce(gldite.nombre_en, gldite.nombre) as item_en,
       gldite.id_juego,
       gldite.calidad,
       gldite.icono_url,
       gldbmo.cantidad,
       gldbmo.quedan
from public.gld_banco_movimientos gldbmo
join public.gld_miembros gldmie on gldmie.id = gldbmo.gldmie_id
join public.gld_items gldite on gldite.id = gldbmo.gldite_id
where gldbmo.situacion = 'ACTIVO';

create view app.gldite_catalogo_v as
select gldite.id,
       gldite.id_juego,
       gldite.nombre,
       coalesce(gldite.nombre_en, gldite.nombre) as nombre_en,
       gldite.calidad,
       gldite.tipo,
       gldite.icono_url,
       coalesce(gldbst.cantidad, 0) as cantidad,
       gldite.buscar
from public.gld_items gldite
left join public.gld_banco_stocks gldbst on gldbst.gldite_id = gldite.id and gldbst.situacion = 'ACTIVO'
where gldite.situacion = 'ACTIVO';

-- ------------------------------------------------------------------- Cuentas
create view app.segusu_cuentas_v as
select gldmie.id as gldmie_id,
       gldmie.nombre,
       gldmie.rango,
       gldmie.rango_previo,
       gldcla.nombre as clase,
       segusu.id as segusu_id,
       segusu.usuario,
       case
         when segusu.id is null then 'SIN_CUENTA'
         when segusu.situacion = 'INACTIVO' then 'BLOQUEADA'
         when segusu.auth_id is null then 'INVITADA'
         else 'ACTIVA'
       end as estado,
       (select max(segcod.vence_el)
        from public.seg_codigos segcod
        where segcod.segusu_id = segusu.id
          and segcod.situacion = 'ACTIVO'
          and segcod.vence_el > now()) as codigo_hasta,
       segusu.ultimo_ingreso,
       (select string_agg(segper.nombre, ', ' order by segper.orden)
        from public.seg_permisos_usuarios segpus
        join public.seg_permisos segper on segper.id = segpus.segper_id
        where segpus.segusu_id = segusu.id
          and segpus.situacion = 'ACTIVO') as permisos
from public.gld_miembros gldmie
left join public.gld_personajes gldper on gldper.gldmie_id = gldmie.id and gldper.es_principal = 'S'
     and gldper.situacion = 'ACTIVO'
left join public.gld_clases gldcla on gldcla.id = gldper.gldcla_id
left join public.seg_usuarios segusu on segusu.gldmie_id = gldmie.id and segusu.situacion <> 'ANULADO'
where gldmie.situacion = 'ACTIVO'
  and (select app.segper_puede('CUENTAS'));

create view app.segpus_permisos_v as
select segusu.id as segusu_id,
       segper.codigo,
       segper.nombre,
       segper.descripcion,
       segper.orden,
       segpus.id is not null as tiene
from public.seg_usuarios segusu
join public.gld_miembros gldmie on gldmie.id = segusu.gldmie_id and gldmie.rango = 'OFFICER'
join public.seg_permisos segper on segper.situacion = 'ACTIVO'
left join public.seg_permisos_usuarios segpus on segpus.segusu_id = segusu.id and segpus.segper_id = segper.id
     and segpus.situacion = 'ACTIVO'
where (select app.segper_puede('CUENTAS'));

revoke all on all tables in schema app from public, anon, authenticated;
