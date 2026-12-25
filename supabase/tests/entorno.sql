-- =============================================================================
-- Un PostgreSQL común, preparado para parecerse a Supabase
-- =============================================================================
-- Solo para las pruebas: crea los roles, los esquemas auth y extensions, y lo
-- mínimo que usan las migraciones. En Supabase todo esto ya existe.
-- Se corre como superusuario; las migraciones, después, como postgres.
-- =============================================================================
do $$
declare
  v_rol text;
begin
  foreach v_rol in array array['anon', 'authenticated', 'service_role', 'postgres'] loop
    if not exists (select 1 from pg_roles where rolname = v_rol) then
      execute format('create role %I', v_rol);
    end if;
  end loop;
end $$;
alter role service_role bypassrls;
alter role postgres bypassrls;
grant anon, authenticated, service_role to postgres;

create schema extensions;
create schema auth;
grant usage on schema extensions, auth to postgres, anon, authenticated, service_role;
grant usage, create on schema public to postgres;
grant usage on schema public to anon, authenticated, service_role;
grant create on database :"base" to postgres;
create extension pgcrypto schema extensions;

create table auth.users (
  instance_id uuid, id uuid primary key, aud varchar(255), role varchar(255), email varchar(255),
  encrypted_password varchar(255), email_confirmed_at timestamptz, invited_at timestamptz,
  confirmation_token varchar(255), confirmation_sent_at timestamptz, recovery_token varchar(255),
  recovery_sent_at timestamptz, email_change_token_new varchar(255), email_change varchar(255),
  email_change_sent_at timestamptz, last_sign_in_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  is_super_admin boolean, created_at timestamptz, updated_at timestamptz, phone text unique, phone_change text,
  banned_until timestamptz, is_sso_user boolean not null default false, deleted_at timestamptz,
  is_anonymous boolean not null default false);
create unique index users_email_partial_key on auth.users (email) where is_sso_user = false;
create table auth.identities (
  provider_id text not null, user_id uuid not null references auth.users (id) on delete cascade,
  identity_data jsonb not null, provider text not null, last_sign_in_at timestamptz, created_at timestamptz,
  updated_at timestamptz, email text generated always as (lower(identity_data ->> 'email')) stored,
  id uuid primary key default gen_random_uuid(), unique (provider_id, provider));
create table auth.sessions (
  id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz, updated_at timestamptz);
grant select, insert, update, delete, references, trigger on all tables in schema auth to postgres;
alter table auth.users enable row level security;
alter table auth.identities enable row level security;
alter table auth.sessions enable row level security;

create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;

-- La extensión http, de mentira: anota lo que se quiso mandar y contesta lo que digan
-- prueba.http y prueba.http_contenido. Con un código negativo, falla como sin conexión.
create type extensions.http_header as (field varchar, value varchar);
create type extensions.http_response as (status integer, content_type varchar, headers extensions.http_header[], content varchar);
create type extensions.http_request as (method varchar, uri varchar, headers extensions.http_header[], content_type varchar, content varchar);
create table extensions.enviados (id bigint generated always as identity, uri text, content jsonb);
grant all on extensions.enviados to postgres;
create function extensions.http_header(field varchar, value varchar) returns extensions.http_header
  language sql as $$ select (field, value)::extensions.http_header $$;
create function extensions.http_set_curlopt(curlopt varchar, value varchar) returns boolean language sql as $$ select true $$;
create function extensions.http(request extensions.http_request) returns extensions.http_response language plpgsql as $$
declare
  v_codigo integer := coalesce(nullif(current_setting('prueba.http', true), ''), '204')::integer;
begin
  if v_codigo < 0 then
    raise exception 'Couldn''t resolve host name';
  end if;
  insert into extensions.enviados (uri, content) values (request.uri, request.content::jsonb);
  return (v_codigo, 'application/json', null, coalesce(current_setting('prueba.http_contenido', true), ''))::extensions.http_response;
end $$;
