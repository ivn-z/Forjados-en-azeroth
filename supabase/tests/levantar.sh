#!/usr/bin/env bash
# Crea una base de cero y le corre todas las migraciones.
#   PGHOST, PGPORT, PGUSER (superusuario) y PGPASSWORD dicen dónde; la base es $1.
set -euo pipefail
base="${1:-forjados_prueba}"
aca="$(cd "$(dirname "$0")" && pwd)"
export PGOPTIONS='--client-min-messages=warning'
psql -X -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $base" -c "create database $base encoding 'UTF8' template template0"
psql -X -q -v ON_ERROR_STOP=1 -d "$base" -v base="$base" -f "$aca/entorno.sql"
for migracion in "$aca"/../migrations/*.sql; do
  # En Supabase la extensión http existe; acá está la de mentira.
  sed 's/^create extension if not exists http .*$//' "$migracion" |
    psql -X -q -v ON_ERROR_STOP=1 -d "$base" --single-transaction -c 'set role postgres' -f -
done
echo "Listo: $base, con $(ls "$aca"/../migrations/*.sql | wc -l) migraciones."
