-- =============================================================================
-- Datos de ejemplo, para desarrollar. Todos los nombres son inventados.
-- =============================================================================
-- `supabase start` y `supabase db reset` lo corren solos en la base local. No va en
-- producción: si la guild ya tiene a alguien, no hace nada.
-- Nadie tiene contraseña. El GM se crea desde /primer-gm con el código de
-- `select app.instalacion_codigo();` y los demás entran con un código que les da el GM.
-- =============================================================================
do $$
declare
  c_zona  constant text := 'America/Argentina/Buenos_Aires';
  v_hoy   date := (now() at time zone c_zona)::date;
  v_id    bigint;
  v_raid  bigint;
  f       record;
begin
  if exists (select 1 from public.gld_miembros) then
    raise notice 'La guild ya tiene gente: no se cargan los ejemplos.';
    return;
  end if;
  perform set_config('search_path', 'app, public, extensions', true);
  -- Las listas de ejemplo no existen: a softres.it no se le pregunta por ellas.
  update public.seg_parametros set valor = 0 where codigo = 'SOFTRES_SEGUNDOS';

  -- La gente y sus personajes. El primero de cada uno es su main. Morvain no puso apellido:
  -- en la beta le queda Forever, y al terminarla se lo pide el tablón.
  for f in
    select * from (values
      ('Elyndra', 'Alba',    'OFFICER', 'SACERDOTE', 'HEALER', 210, 'Elyrel',  'DRUIDA',    'HEALER'),
      ('Vexa',    'Ceniza',  'OFFICER', 'MAGO',      'DPS',    205, 'Vexilia', 'BRUJO',     'DPS'),
      ('Kaelmar', 'Yunque',  'RAIDER',  'PALADIN',   'HEALER', 180, null,      null,        null),
      ('Sylwen',  'Roble',   'RAIDER',  'DRUIDA',    'TANQUE', 178, 'Sylvara', 'CAZADOR',   'DPS'),
      ('Narela',  'Rocío',   'RAIDER',  'DRUIDA',    'HEALER', 150, null,      null,        null),
      ('Rokgar',  'Filo',    'RAIDER',  'PICARO',    'DPS',    149, null,      null,        null),
      ('Lunaria', 'Vientos', 'RAIDER',  'CAZADOR',   'DPS',    140, null,      null,        null),
      ('Orvek',   'Sombra',  'RAIDER',  'BRUJO',     'DPS',    122, null,      null,        null),
      ('Zarha',   'Trueno',  'RAIDER',  'CHAMAN',    'DPS',    121, 'Zarhika', 'SACERDOTE', 'HEALER'),
      ('Brumdir', 'Escudo',  'RAIDER',  'GUERRERO',  'TANQUE', 95,  null,      null,        null),
      ('Thessa',  'Niebla',  'PRUEBA',  'SACERDOTE', 'DPS',    30,  null,      null,        null),
      ('Morvain', null,      'PRUEBA',  'MAGO',      'DPS',    12,  null,      null,        null),
      ('Quillan', 'Arco',    'SOCIAL',  'CAZADOR',   'DPS',    60,  null,      null,        null))
      gente (nombre, apellido, rango, clase, rol, hace, alt, alt_clase, alt_rol)
  loop
    insert into public.gld_miembros (nombre, rango, fecha_alta, situacion)
    values (f.nombre, f.rango, v_hoy - f.hace, 'ACTIVO') returning id into v_id;
    insert into public.gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal)
    values (v_id, gldcla_obtener_id(f.clase), f.nombre, f.apellido, f.rol, 'S');
    if f.alt is not null then
      insert into public.gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal)
      values (v_id, gldcla_obtener_id(f.alt_clase), f.alt, f.apellido, f.alt_rol, 'N');
    end if;
    insert into public.seg_usuarios (gldmie_id, usuario, situacion) values (v_id, upper(f.nombre), 'ACTIVO');
  end loop;

  insert into public.gld_miembros (nombre, rango, fecha_alta, fecha_baja, motivo_baja, situacion)
  values ('Dornak', 'RAIDER', v_hoy - 190, v_hoy - 20, 'Se mudó y no llega a los horarios.', 'INACTIVO') returning id into v_id;
  insert into public.gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal) values (v_id, gldcla_obtener_id('GUERRERO'), 'Dornak', 'Fuelle', 'DPS', 'S');
  insert into public.gld_miembros (nombre, rango, mensaje_ingreso, situacion)
  values ('Elandra', 'PRUEBA', 'Juego martes y sábados. Vengo de Classic con todo hecho.', 'NUEVO') returning id into v_id;
  insert into public.gld_personajes (gldmie_id, gldcla_id, nombre, apellido, rol, es_principal) values (v_id, gldcla_obtener_id('CHAMAN'), 'Elandra', 'Marea', 'HEALER', 'S');

  -- Raids: tres abiertas y cuatro que ya se jugaron.
  for f in
    select * from (values
      ('Barrow Deeps',   2, 'ABIERTO'), ('Hyjal Summit', 5, 'ABIERTO'), ('Onyxia''s Lair', 9, 'ABIERTO'),
      ('Barrow Deeps',  -5, 'CERRADO'), ('Hyjal Summit', -9, 'CERRADO'), ('Barrow Deeps', -12, 'CERRADO'), ('Onyxia''s Lair', -16, 'CERRADO'))
      raids (nombre, en, estado)
  loop
    insert into public.gld_eventos (gldrai_id, inicio, estado)
    select gldrai.id, (v_hoy + f.en + time '21:00') at time zone c_zona, f.estado
    from public.gld_raids gldrai where gldrai.nombre = f.nombre
    returning id into v_raid;
    insert into public.gld_eventos_cores (gldeve_id, core, softres_url, jefes_muertos)
    select v_raid, 1, case when f.en = 2 then 'https://softres.it/raid/Ejemplo1' end, case when f.estado = 'CERRADO' then gldrai.jefes end
    from public.gld_raids gldrai where gldrai.nombre = f.nombre;
    -- Va casi toda la gente; en cada raid falta alguien distinto.
    insert into public.gld_respuestas (gldeve_id, gldper_id, respuesta, comentario)
    select v_raid, gldper.id,
           case (gldper.id + v_raid) % 7 when 0 then 'TARDE' when 1 then 'DUDA' when 2 then 'NO' else 'VOY' end,
           case (gldper.id + v_raid) % 7 when 0 then 'Salgo del trabajo a las nueve' end
    from public.gld_personajes gldper
    join public.gld_miembros gldmie on gldmie.id = gldper.gldmie_id
    where gldmie.situacion = 'ACTIVO' and gldper.es_principal = 'S' and gldmie.rango <> 'SOCIAL'
      and (f.en <> 9 or gldper.id % 3 = 0);
    if f.estado = 'CERRADO' then
      insert into public.gld_asistencias (gldeve_id, gldper_id, estado, core)
      select v_raid, gldres.gldper_id,
             case gldres.respuesta when 'VOY' then 'PRESENTE' when 'TARDE' then 'TARDE' when 'DUDA' then 'BANCA' else 'AUSENTE' end,
             1
      from public.gld_respuestas gldres where gldres.gldeve_id = v_raid;
    end if;
  end loop;

  -- Algunos ítems del juego. El catálogo entero se carga aparte (docs/DEPLOYMENT.md).
  insert into public.gld_banco_stocks (gldite_id, cantidad)
  select gldite_obtener_id(nombre, numero, tipo, calidad, icono, ingles), cantidad
  from (values
    ('Frasco de los titanes', 13510, 'CONSUMIBLES', 'COMUN', 'inv_potion_62', 'Flask of the Titans', 6),
    ('Poción de maná sublime', 13444, 'CONSUMIBLES', 'COMUN', 'inv_potion_76', 'Major Mana Potion', 84),
    ('Poción de Protección contra el Fuego superior', 13457, 'CONSUMIBLES', 'COMUN', 'inv_potion_24', 'Greater Fire Protection Potion', 37),
    ('Hojasueño', 13463, 'MATERIALES', 'COMUN', 'inv_misc_herb_dreamfoil', 'Dreamfoil', 120),
    ('Loto negro', 13468, 'MATERIALES', 'POCO_COMUN', 'inv_misc_herb_blacklotus', 'Black Lotus', 4),
    ('Cristal nexo', 20725, 'MATERIALES', 'EPICO', 'inv_enchant_shardnexuslarge', 'Nexus Crystal', 11),
    ('Barra de arcanita', 12360, 'MATERIALES', 'POCO_COMUN', 'inv_misc_stonetablet_05', 'Arcanite Bar', 9))
    banco (nombre, numero, tipo, calidad, icono, ingles, cantidad);
  insert into public.gld_banco_movimientos (gldmie_id, gldite_id, tipo, cantidad, quedan)
  select (select id from public.gld_miembros where nombre = 'Elyndra'), gldbst.gldite_id, 'DEPOSITO', gldbst.cantidad, gldbst.cantidad
  from public.gld_banco_stocks gldbst order by gldbst.id;
  insert into public.gld_banco_pedidos (gldmie_id, gldite_id, cantidad)
  select gldmie.id, gldite.id, pedido.cantidad
  from (values ('Orvek', 13444, 10), ('Rokgar', 13510, 1), ('Zarha', 13468, 6)) pedido (nombre, numero, cantidad)
  join public.gld_miembros gldmie on gldmie.nombre = pedido.nombre
  join public.gld_items gldite on gldite.id_juego = pedido.numero;

  insert into public.gld_loots (gldeve_id, gldper_id, gldite_id, jefe)
  select gldeve.id, gldper.id, gldite_obtener_id(loot.nombre, loot.numero, 'EQUIPO', loot.calidad, loot.icono, loot.ingles), loot.jefe
  from (values
    ('Elyndra', 'Mantón de Sapphiron', 17078, 'EPICO', 'inv_misc_cape_16', 'Sapphiron Drape', 'Chillhowl', -5),
    ('Rokgar', 'Trueno Furioso, espada bendita del Hijo del Viento', 19019, 'LEGENDARIO', 'inv_sword_39', 'Thunderfury, Blessed Blade of the Windseeker', 'Tangleclaw', -12))
    loot (persona, nombre, numero, calidad, icono, ingles, jefe, en)
  join public.gld_personajes gldper on gldper.nombre = loot.persona
  join public.gld_eventos gldeve on (gldeve.inicio at time zone c_zona)::date = v_hoy + loot.en;
end $$;
