-- PreciosPro Atlanta — tablas de respaldo (ronda 2)
-- Hoy app_snapshots y price_history_events responden 404: no existen.
-- Este archivo SOLO crea esas tablas y deja que la llave anon actual
-- pueda insertar y leer. No activa el bloqueo de Auth.
--
-- Cómo ejecutarlo:
-- 1. Abre el proyecto de Supabase → SQL Editor.
-- 2. Pega este archivo completo y pulsa Run.
-- 3. No pegues aquí la service_role ni ninguna llave.
-- 4. La app y las automatizaciones REST siguen usando la fila app_state id=main.
--    No hace falta cambiar las automatizaciones.
--
-- Cuando más adelante actives Auth, usa migration_preciospro.sql
-- y entonces las automatizaciones necesitarán service_role o un usuario.

create table if not exists public.price_history_events (
  id bigserial primary key,
  market text not null,
  product_id text not null,
  recorded_at timestamptz not null default now(),
  prices jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists price_history_events_market_product_idx
  on public.price_history_events (market, product_id, recorded_at desc);

create table if not exists public.app_snapshots (
  market text not null,
  snap_date date not null,
  product_count integer,
  history_count integer,
  data jsonb,
  created_at timestamptz not null default now(),
  primary key (market, snap_date)
);

-- RLS apagado a propósito: la llave anon de hoy puede insertar.
alter table public.price_history_events disable row level security;
alter table public.app_snapshots disable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert on public.price_history_events to anon, authenticated;
grant select, insert, update on public.app_snapshots to anon, authenticated;
grant usage, select on sequence public.price_history_events_id_seq to anon, authenticated;

-- Tampa puede usar las mismas tablas con market = 'tampa'.
