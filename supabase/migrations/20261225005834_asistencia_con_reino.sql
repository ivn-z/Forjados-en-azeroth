-- =============================================================================
-- Forjados en Azeroth: la lista de asistencia, con el reino pegado al nombre
-- =============================================================================
-- Muchos addons copian "Nombre-Reino". Vale igual que el nombre solo.
-- =============================================================================

create or replace function app.gldasi_importar(p_gldeve_id bigint, p_nombres text, out cargados integer, out sin_reconocer text)
language plpgsql security definer set search_path = app, public, extensions, pg_temp as $$
declare
  v_nombre    text;
  v_cuantos   integer;
  v_gldper_id bigint;
begin
  perform gldasi_evento_vld(p_gldeve_id);
  cargados := 0;
  for v_nombre in
    select btrim(parte)
    from regexp_split_to_table(left(p_nombres, 32000), '[,;\r\n]+') with ordinality partes (parte, orden)
    where btrim(parte) <> ''
    order by orden
  loop
    select count(*), max(gldper.id) into v_cuantos, v_gldper_id
    from gld_personajes gldper
    where gldper.situacion = 'ACTIVO'
      and array[upper(gldper.nombre), upper(concat_ws(' ', gldper.nombre, gldper.apellido))]
          && array[upper(v_nombre), upper(btrim(split_part(v_nombre, '-', 1)))];
    if v_cuantos = 1 then
      perform gldasi_guardar(p_gldeve_id, v_gldper_id, 'PRESENTE');
      cargados := cargados + 1;
    else
      sin_reconocer := left(concat_ws(', ', sin_reconocer, v_nombre), 4000);
    end if;
  end loop;
  if cargados > 0 then
    perform gldasi_completar_ausentes(p_gldeve_id);
  end if;
end $$;
