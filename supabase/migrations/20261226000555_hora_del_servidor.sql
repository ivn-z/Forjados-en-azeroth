-- =============================================================================
-- Forjados en Azeroth: todos los horarios, en la hora del servidor del juego
-- =============================================================================
-- Cada raid sigue siendo en el mismo momento: cambia con qué reloj se dice. El del juego
-- marca la hora del centro de Estados Unidos, tres horas menos que la argentina, o dos
-- cuando allá es verano. La web hace la misma cuenta en lib/fechas.ts.
-- La importación de la app anterior no cambia: ahí las raids están en hora argentina.
-- =============================================================================

create or replace function app.segpar_obtener_hora(p_fecha timestamptz default now()) returns timestamp
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select p_fecha at time zone 'America/Chicago'
$$;

-- El día y la hora de una raid en el mensaje para la guild.
create or replace function app.fecha_larga(p_fecha timestamptz) returns text
language sql stable set search_path = app, public, extensions, pg_temp as $$
  select (array['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'])[extract(dow from hora)::integer + 1]
      || ' ' || extract(day from hora) || ' de '
      || (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
                'noviembre', 'diciembre'])[extract(month from hora)::integer]
      || ', ' || to_char(hora, 'HH24:MI') || ' hora del servidor'
  from segpar_obtener_hora(p_fecha) hora
$$;
