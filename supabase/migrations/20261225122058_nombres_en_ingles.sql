-- =============================================================================
-- Forjados en Azeroth: el nombre en inglés de los ítems que se llaman igual en los dos
-- =============================================================================
-- El archivo del catálogo deja vacío el inglés cuando es igual al español. Un texto vacío
-- no es lo mismo que no tener nada, y con los nombres en inglés esos ítems salían en blanco.
-- =============================================================================

create or replace function app.gldite_cargar(p_datos jsonb) returns integer
language plpgsql set search_path = app, public, extensions, pg_temp as $$
declare
  v_cuantos integer;
begin
  insert into gld_items (id_juego, nombre, nombre_en, calidad, tipo, icono_url)
  select (item ->> 0)::integer,
         item ->> 1,
         coalesce(limpio(item ->> 2), item ->> 1),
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

update public.gld_items set nombre_en = nombre where btrim(nombre_en) = '';

alter table public.gld_items
  add constraint gldite_nombre_ck check (btrim(nombre) <> ''),
  add constraint gldite_nombre_en_ck check (btrim(nombre_en) <> '');
