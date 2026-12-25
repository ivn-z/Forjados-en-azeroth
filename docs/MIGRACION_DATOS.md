# Traer los datos de Oracle

La app nueva arranca con sus catálogos: clases, raids, permisos, guías y los ítems del juego. Lo que haya en la app anterior se trae con una consulta y una función. Se puede repetir las veces que haga falta: lo que ya se trajo no se duplica ni se pisa.

**No se borra nada en Oracle.** La consulta solo lee. Retirar esa app es una decisión aparte.

## Qué viaja y qué no

| Viaja | No viaja |
|---|---|
| Miembros, personajes, rangos, altas y bajas | Contraseñas |
| Cuentas y permisos | Códigos e invitaciones |
| Raids, respuestas, grupos como están hoy, asistencia y loot | La historia de cada cambio en los grupos |
| Banco, pedidos y movimientos | La URL de Discord: se conecta de nuevo |
| Notas y auditoría | Avisos |

Las contraseñas no se pueden traer: están cifradas con otro método, y no hay forma de volver atrás. Cada persona queda como invitada. El GM le genera un código desde **Miembros, Cuentas y permisos**, y con ese código elige una nueva sin perder su usuario.

Quien ya se haya registrado en la app nueva con el mismo personaje es la misma persona: se le suma lo que tenía y sigue con su contraseña.

En la app anterior el apellido era optativo. Los personajes que vengan sin él entran igual: en la beta les queda Forever, y cuando no hay beta a cada uno se lo pide su tablón.

## Los pasos

1. Hacé una copia de Oracle, con la exportación de la aplicación y del esquema.
2. En SQL Workshop, SQL Commands, corré la consulta de abajo. Copiá el resultado entero: empieza con `{"miembros"`.
3. En el editor SQL de Supabase, pegalo acá y corrélo:

   ```sql
   select app.importar($json$ACA VA LO QUE COPIASTE$json$::jsonb);
   ```

   Si el servidor de Oracle guardaba las fechas en otro huso que UTC, va como segundo dato: `, 'America/Argentina/Buenos_Aires'`.

4. La respuesta dice cuántas filas se trajeron de cada tabla. Comparalas con las de Oracle. Lo anulado no se trae.
5. Volvé a correr el paso 3. Todas las `nuevas` tienen que dar 0.
6. Mirá la app: el roster, el historial de alguien con varias raids y las cantidades del banco.

El resultado tiene datos de la guild. No lo subas a este repositorio, y borralo cuando termines.

## La consulta

Las pruebas comprueban la importación con datos en este formato. La consulta en sí todavía no se corrió contra el servidor anterior.

```sql
DECLARE
  V_DATOS CLOB;
BEGIN
  SELECT JSON_OBJECT(
    'miembros' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(GLDMIE.* RETURNING CLOB) RETURNING CLOB) FROM GLD_MIEMBROS GLDMIE) FORMAT JSON,
    'personajes' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'ID' VALUE GLDPER.ID, 'GLDMIE_ID' VALUE GLDPER.GLDMIE_ID, 'NOMBRE' VALUE GLDPER.NOMBRE,
               'APELLIDO' VALUE GLDPER.APELLIDO, 'ESPECIALIZACION' VALUE GLDPER.ESPECIALIZACION, 'ROL' VALUE GLDPER.ROL,
               'ES_PRINCIPAL' VALUE GLDPER.ES_PRINCIPAL, 'CLASE' VALUE GLDCLA.CODIGO, 'SITUACION' VALUE GLDPER.SITUACION,
               'DATE_CREATED' VALUE GLDPER.DATE_CREATED, 'CREATED_BY' VALUE GLDPER.CREATED_BY RETURNING CLOB) RETURNING CLOB)
      FROM GLD_PERSONAJES GLDPER JOIN GLD_CLASES GLDCLA ON GLDCLA.ID = GLDPER.GLDCLA_ID) FORMAT JSON,
    'usuarios' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(SEGUSU.* RETURNING CLOB) RETURNING CLOB) FROM SEG_USUARIOS SEGUSU) FORMAT JSON,
    'permisos' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'SEGUSU_ID' VALUE SEGPUS.SEGUSU_ID, 'PERMISO' VALUE SEGPER.CODIGO, 'SITUACION' VALUE SEGPUS.SITUACION
               RETURNING CLOB) RETURNING CLOB)
      FROM SEG_PERMISOS_USUARIOS SEGPUS JOIN SEG_PERMISOS SEGPER ON SEGPER.ID = SEGPUS.SEGPER_ID) FORMAT JSON,
    'eventos' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'ID' VALUE GLDEVE.ID, 'RAID' VALUE GLDRAI.NOMBRE, 'INICIO' VALUE GLDEVE.INICIO, 'CORES' VALUE GLDEVE.CORES,
               'ESTADO' VALUE GLDEVE.ESTADO, 'PUBLICADO_EL' VALUE GLDEVE.PUBLICADO_EL, 'ENVIADO_EL' VALUE GLDEVE.ENVIADO_EL,
               'SITUACION' VALUE GLDEVE.SITUACION, 'DATE_CREATED' VALUE GLDEVE.DATE_CREATED,
               'CREATED_BY' VALUE GLDEVE.CREATED_BY RETURNING CLOB) RETURNING CLOB)
      FROM GLD_EVENTOS GLDEVE JOIN GLD_RAIDS GLDRAI ON GLDRAI.ID = GLDEVE.GLDRAI_ID) FORMAT JSON,
    'cores' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(GLDECO.* RETURNING CLOB) RETURNING CLOB) FROM GLD_EVENTOS_CORES GLDECO) FORMAT JSON,
    'respuestas' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(GLDRES.* RETURNING CLOB) RETURNING CLOB) FROM GLD_RESPUESTAS GLDRES) FORMAT JSON,
    'grupos' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(GLDGRU.* RETURNING CLOB) RETURNING CLOB)
      FROM GLD_GRUPOS GLDGRU WHERE GLDGRU.SITUACION = 'ACTIVO') FORMAT JSON,
    'asistencias' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(GLDASI.* RETURNING CLOB) RETURNING CLOB) FROM GLD_ASISTENCIAS GLDASI) FORMAT JSON,
    'loots' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'ID' VALUE GLDLOO.ID, 'GLDEVE_ID' VALUE GLDLOO.GLDEVE_ID, 'GLDPER_ID' VALUE GLDLOO.GLDPER_ID,
               'JEFE' VALUE GLDLOO.JEFE, 'ITEM' VALUE GLDITE.NOMBRE, 'ITEM_EN' VALUE GLDITE.NOMBRE_EN,
               'ID_JUEGO' VALUE GLDITE.ID_JUEGO, 'TIPO_ITEM' VALUE GLDITE.TIPO, 'CALIDAD' VALUE GLDITE.CALIDAD,
               'ICONO_URL' VALUE GLDITE.ICONO_URL, 'SITUACION' VALUE GLDLOO.SITUACION,
               'DATE_CREATED' VALUE GLDLOO.DATE_CREATED, 'CREATED_BY' VALUE GLDLOO.CREATED_BY RETURNING CLOB) RETURNING CLOB)
      FROM GLD_LOOTS GLDLOO JOIN GLD_ITEMS GLDITE ON GLDITE.ID = GLDLOO.GLDITE_ID) FORMAT JSON,
    'pedidos' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'ID' VALUE GLDBPE.ID, 'GLDMIE_ID' VALUE GLDBPE.GLDMIE_ID, 'SEGUSU_ID' VALUE GLDBPE.SEGUSU_ID,
               'CANTIDAD' VALUE GLDBPE.CANTIDAD, 'ESTADO' VALUE GLDBPE.ESTADO, 'ENTREGADO' VALUE GLDBPE.ENTREGADO,
               'MOTIVO' VALUE GLDBPE.MOTIVO, 'RESUELTO_EL' VALUE GLDBPE.RESUELTO_EL, 'ITEM' VALUE GLDITE.NOMBRE,
               'ITEM_EN' VALUE GLDITE.NOMBRE_EN, 'ID_JUEGO' VALUE GLDITE.ID_JUEGO, 'TIPO_ITEM' VALUE GLDITE.TIPO,
               'CALIDAD' VALUE GLDITE.CALIDAD, 'ICONO_URL' VALUE GLDITE.ICONO_URL, 'SITUACION' VALUE GLDBPE.SITUACION,
               'DATE_CREATED' VALUE GLDBPE.DATE_CREATED, 'CREATED_BY' VALUE GLDBPE.CREATED_BY RETURNING CLOB) RETURNING CLOB)
      FROM GLD_BANCO_PEDIDOS GLDBPE JOIN GLD_ITEMS GLDITE ON GLDITE.ID = GLDBPE.GLDITE_ID) FORMAT JSON,
    'stocks' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'ID' VALUE GLDBST.ID, 'CANTIDAD' VALUE GLDBST.CANTIDAD, 'ITEM' VALUE GLDITE.NOMBRE,
               'ITEM_EN' VALUE GLDITE.NOMBRE_EN, 'ID_JUEGO' VALUE GLDITE.ID_JUEGO, 'TIPO_ITEM' VALUE GLDITE.TIPO,
               'CALIDAD' VALUE GLDITE.CALIDAD, 'ICONO_URL' VALUE GLDITE.ICONO_URL, 'SITUACION' VALUE GLDBST.SITUACION,
               'DATE_CREATED' VALUE GLDBST.DATE_CREATED, 'CREATED_BY' VALUE GLDBST.CREATED_BY RETURNING CLOB) RETURNING CLOB)
      FROM GLD_BANCO_STOCKS GLDBST JOIN GLD_ITEMS GLDITE ON GLDITE.ID = GLDBST.GLDITE_ID) FORMAT JSON,
    'movimientos' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
               'ID' VALUE GLDBMO.ID, 'GLDMIE_ID' VALUE GLDBMO.GLDMIE_ID, 'GLDBPE_ID' VALUE GLDBMO.GLDBPE_ID,
               'TIPO' VALUE GLDBMO.TIPO, 'CANTIDAD' VALUE GLDBMO.CANTIDAD, 'QUEDAN' VALUE GLDBMO.QUEDAN,
               'ITEM' VALUE GLDITE.NOMBRE, 'ITEM_EN' VALUE GLDITE.NOMBRE_EN, 'ID_JUEGO' VALUE GLDITE.ID_JUEGO,
               'TIPO_ITEM' VALUE GLDITE.TIPO, 'CALIDAD' VALUE GLDITE.CALIDAD, 'ICONO_URL' VALUE GLDITE.ICONO_URL,
               'SITUACION' VALUE GLDBMO.SITUACION, 'DATE_CREATED' VALUE GLDBMO.DATE_CREATED,
               'CREATED_BY' VALUE GLDBMO.CREATED_BY RETURNING CLOB) RETURNING CLOB)
      FROM GLD_BANCO_MOVIMIENTOS GLDBMO JOIN GLD_ITEMS GLDITE ON GLDITE.ID = GLDBMO.GLDITE_ID) FORMAT JSON,
    'notas' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(GLDNOT.* RETURNING CLOB) RETURNING CLOB) FROM GLD_NOTAS GLDNOT) FORMAT JSON,
    'auditorias' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT(SEGAUD.* RETURNING CLOB) RETURNING CLOB) FROM SEG_AUDITORIAS SEGAUD) FORMAT JSON
    RETURNING CLOB)
  INTO V_DATOS
  FROM DUAL;

  FOR PARTE IN 0 .. CEIL(DBMS_LOB.GETLENGTH(V_DATOS) / 4000) - 1 LOOP
    HTP.PRN(APEX_ESCAPE.HTML(DBMS_LOB.SUBSTR(V_DATOS, 4000, PARTE * 4000 + 1)));
  END LOOP;
END;
```
