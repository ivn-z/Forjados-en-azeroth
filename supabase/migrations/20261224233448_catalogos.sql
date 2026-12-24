-- =============================================================================
-- Forjados en Azeroth: lo que la app necesita para arrancar
-- =============================================================================
-- Se puede volver a correr: solo carga lo que falta y no pisa lo que hayan cambiado.
-- El catálogo de ítems va aparte, porque son más de veinte mil: está explicado en
-- docs/DEPLOYMENT.md.
-- =============================================================================

-- -------------------------------------------------------------------- Clases
insert into public.gld_clases (codigo, nombre, color)
values
  ('GUERRERO', 'Guerrero', '#C69B6D'),
  ('PALADIN', 'Paladín', '#F48CBA'),
  ('CAZADOR', 'Cazador', '#AAD372'),
  ('PICARO', 'Pícaro', '#FFF068'),
  ('SACERDOTE', 'Sacerdote', '#F2F2F2'),
  ('CHAMAN', 'Chamán', '#3D94FF'),
  ('MAGO', 'Mago', '#45CBEE'),
  ('BRUJO', 'Brujo', '#9A9BF2'),
  ('DRUIDA', 'Druida', '#FF8A2B')
on conflict (codigo) do nothing;

-- --------------------------------------------------------------------- Raids
insert into public.gld_raids (nombre, lugares, jefes, tanques, healers, dps, escena, icono_url)
values
  ('Barrow Deeps', 10, 8, 2, 2, 6, 'tumulo', 'https://wow.zamimg.com/images/wow/icons/large/spell_arcane_teleportmoonglade.jpg'),
  ('Hyjal Summit', 20, 13, 2, 5, 13, 'cumbre', 'https://wow.zamimg.com/images/wow/icons/large/spell_nature_natureguardian.jpg'),
  ('Onyxia''s Lair', 40, 1, null, null, null, 'guarida', 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_head_dragon_01.jpg')
on conflict (nombre) do nothing;

-- --------------------------------- Permisos que el GM puede dar a un officer
insert into public.seg_permisos (codigo, nombre, descripcion, orden, inicial)
values
  ('GRUPOS', 'Raids y grupos', 'Abrir la anotación, armar los grupos, publicarlos y enviarlos', 1, 'S'),
  ('BANCO', 'Banco', 'Cargar qué hay y resolver las solicitudes', 2, 'S'),
  ('ASISTENCIA', 'Asistencia y loot', 'Tomar asistencia, cargar loot y logs, y ver la asistencia de todos', 3, 'N'),
  ('MIEMBROS', 'Altas y bajas', 'Invitar gente, aceptar ingresos, dar de baja y ver los motivos', 4, 'N'),
  ('NOTAS', 'Notas privadas', 'Leer y escribir notas sobre los miembros', 5, 'N'),
  ('CUENTAS', 'Cuentas', 'Generar códigos de acceso y bloquear cuentas de raiders', 6, 'N')
on conflict (codigo) do nothing;

-- ---------------------------------------------------------------- Parámetros
-- BETA_ABIERTA en 1: quien se registra queda aceptado al instante, como officer. Se
-- cambia desde la app, en Cuentas y permisos.
insert into public.seg_parametros (codigo, valor, descripcion)
values
  ('CLAVE_MINIMO', 10, 'Largo mínimo de la contraseña'),
  ('BLOQUEO_INTENTOS', 5, 'Intentos fallidos seguidos antes de frenar la cuenta'),
  ('BLOQUEO_MINUTOS', 15, 'Minutos que queda frenada'),
  ('CODIGO_HORAS', 24, 'Horas que vale un código de acceso'),
  ('INVITACION_HORAS', 168, 'Horas que vale una invitación: el código de alguien que todavía no entró'),
  ('INGRESOS_MAXIMO', 30, 'Pedidos de ingreso sin responder que se aceptan a la vez. Con la beta abierta, cuentas nuevas por día'),
  ('BETA_ABIERTA', 1, 'Beta abierta. 1: quien se registra entra al instante y como officer. 0: espera a que lo acepten. Se cambia desde Cuentas y permisos')
on conflict (codigo) do nothing;

-- --------------------------------------------------------------------- Guías
insert into public.gld_guias (seccion, nombre, url, duracion, icono_url, orden)
values
  ('Barrow Deeps', 'Mapa de la raid', 'https://wowfguides.com/barrow-deeps/#map', null, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_map_01.jpg', 101),
  ('Barrow Deeps', 'Chillhowl', 'https://wowfguides.com/barrow-deeps/chillhowl/', 146, 'https://wow.zamimg.com/images/wow/icons/large/ability_mount_whitedirewolf.jpg', 102),
  ('Barrow Deeps', 'Tangleclaw', 'https://wowfguides.com/barrow-deeps/tangleclaw/', 131, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_monsterclaw_04.jpg', 103),
  ('Barrow Deeps', 'Amethrax', 'https://wowfguides.com/barrow-deeps/amethrax/', 109, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_gem_amethyst_02.jpg', 104),
  ('Barrow Deeps', 'Khalith', 'https://wowfguides.com/barrow-deeps/khalith/', 132, 'https://wow.zamimg.com/images/wow/icons/large/spell_shadow_charm.jpg', 105),
  ('Barrow Deeps', 'Well of Sorrow', 'https://wowfguides.com/barrow-deeps/well/', 121, 'https://wow.zamimg.com/images/wow/icons/large/spell_frost_summonwaterelemental.jpg', 106),
  ('Barrow Deeps', 'Del''lynar', 'https://wowfguides.com/barrow-deeps/dellynar/', 192, 'https://wow.zamimg.com/images/wow/icons/large/spell_nature_starfall.jpg', 107),
  ('Barrow Deeps', 'Ravus & Darlissa', 'https://wowfguides.com/barrow-deeps/ravus/', 238, 'https://wow.zamimg.com/images/wow/icons/large/spell_shadow_twilight.jpg', 108),
  ('Barrow Deeps', 'Sonya', 'https://wowfguides.com/barrow-deeps/sonya/', 299, 'https://wow.zamimg.com/images/wow/icons/large/spell_holy_elunesgrace.jpg', 109),
  ('Barrow Deeps', 'Umbrinoth', 'https://wowfguides.com/barrow-deeps/umbrinoth/', 446, 'https://wow.zamimg.com/images/wow/icons/large/spell_shadow_antishadow.jpg', 110),
  ('Hyjal Summit', 'Mapa de la raid', 'https://wowfguides.com/hyjal-summit/#map', null, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_map_01.jpg', 201),
  ('Hyjal Summit', 'Bandalar', 'https://wowfguides.com/hyjal-summit/bandalar/', 152, 'https://wow.zamimg.com/images/wow/icons/large/ability_hunter_pet_bear.jpg', 202),
  ('Hyjal Summit', 'Ancient of Decay', 'https://wowfguides.com/hyjal-summit/ancientofdecay/', 176, 'https://wow.zamimg.com/images/wow/icons/large/spell_shadow_plaguecloud.jpg', 203),
  ('Hyjal Summit', 'Gloomlurker', 'https://wowfguides.com/hyjal-summit/gloomlurker/', 149, 'https://wow.zamimg.com/images/wow/icons/large/spell_shadow_nethercloak.jpg', 204),
  ('Hyjal Summit', 'Gharalis', 'https://wowfguides.com/hyjal-summit/gharalis/', 171, 'https://wow.zamimg.com/images/wow/icons/large/ability_druid_forceofnature.jpg', 205),
  ('Hyjal Summit', 'The Haunted', 'https://wowfguides.com/hyjal-summit/haunted/', 223, 'https://wow.zamimg.com/images/wow/icons/large/spell_shadow_requiem.jpg', 206),
  ('Hyjal Summit', 'Battalion', 'https://wowfguides.com/hyjal-summit/battalion/', 255, 'https://wow.zamimg.com/images/wow/icons/large/ability_warrior_battleshout.jpg', 207),
  ('Hyjal Summit', 'Sylvestris', 'https://wowfguides.com/hyjal-summit/sylvestris/', 202, 'https://wow.zamimg.com/images/wow/icons/large/spell_nature_rejuvenation.jpg', 208),
  ('Hyjal Summit', 'Anara', 'https://wowfguides.com/hyjal-summit/anara/', 207, 'https://wow.zamimg.com/images/wow/icons/large/spell_nature_wispsplode.jpg', 209),
  ('Hyjal Summit', 'Minderel', 'https://wowfguides.com/hyjal-summit/minderel/', 189, 'https://wow.zamimg.com/images/wow/icons/large/spell_nature_spiritwolf.jpg', 210),
  ('Hyjal Summit', 'Stillwind', 'https://wowfguides.com/hyjal-summit/stillwind/', 191, 'https://wow.zamimg.com/images/wow/icons/large/spell_nature_cyclone.jpg', 211),
  ('Hyjal Summit', 'Council', 'https://wowfguides.com/hyjal-summit/council/', 247, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_groupneedmore.jpg', 212),
  ('Hyjal Summit', 'Nythus', 'https://wowfguides.com/hyjal-summit/nythus/', 138, 'https://wow.zamimg.com/images/wow/icons/large/ability_creature_cursed_02.jpg', 213),
  ('Hyjal Summit', 'Wild King', 'https://wowfguides.com/hyjal-summit/wildking/', 254, 'https://wow.zamimg.com/images/wow/icons/large/inv_crown_02.jpg', 214),
  ('Onyxia''s Lair', 'Onyxia', 'https://wowfguides.com/onyxias-lair/', 232, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_head_dragon_01.jpg', 301),
  ('Misiones', 'Cozy Sleeping Bag', 'https://wowfguides.com/quests/cozy-sleeping-bag/', 140, 'https://wow.zamimg.com/images/wow/icons/large/inv_misc_bag_10.jpg', 401)
on conflict (url) do nothing;
