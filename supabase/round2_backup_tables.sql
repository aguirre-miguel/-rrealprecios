-- PreciosPro Atlanta — tablas de respaldo (ronda 2, corregido)
-- Crea app_snapshots y price_history_events, que hoy responden 404.
-- RLS queda ENCENDIDO. La llave anon puede INSERTAR, pero NO leer.
-- La lectura de estas tablas es solo con service_role (en el servidor)
-- o con un usuario autenticado.
--
-- Cómo ejecutarlo:
-- 1. Abre el proyecto de Supabase → SQL Editor.
-- 2. Pega este archivo completo y pulsa Run.
-- 3. No pegues aquí la service_role ni ninguna llave.
-- 4. La app y las automatizaciones REST siguen usando app_state id=main.
--    Las automatizaciones no necesitan cambiar por estas tablas.
-- 5. La app, con la llave anon, puede guardar la foto diaria y el historial.
--    No podrá descargar esas fotos hasta que haya sesión o service_role.
--
-- No uses este archivo para bloquear app_state. Eso es migration_preciospro.sql
-- y solo cuando Auth ya esté listo.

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

alter table public.price_history_events enable row level security;
alter table public.app_snapshots enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on public.price_history_events to anon;
grant insert, update on public.app_snapshots to anon;
grant usage, select on sequence public.price_history_events_id_seq to anon, authenticated;
grant select, insert, update on public.price_history_events to authenticated;
grant select, insert, update on public.app_snapshots to authenticated;

drop policy if exists price_history_anon_insert on public.price_history_events;
create policy price_history_anon_insert on public.price_history_events
  for insert to anon with check (true);

drop policy if exists price_history_auth_all on public.price_history_events;
create policy price_history_auth_all on public.price_history_events
  for all to authenticated using (true) with check (true);

drop policy if exists app_snapshots_anon_insert on public.app_snapshots;
create policy app_snapshots_anon_insert on public.app_snapshots
  for insert to anon with check (true);

drop policy if exists app_snapshots_anon_update on public.app_snapshots;
create policy app_snapshots_anon_update on public.app_snapshots
  for update to anon using (true) with check (true);

drop policy if exists app_snapshots_auth_all on public.app_snapshots;
create policy app_snapshots_auth_all on public.app_snapshots
  for all to authenticated using (true) with check (true);

-- La foto diaria usa upsert. Sin SELECT, PostgREST puede rechazar el upsert
-- de anon. Si eso pasa, la app sigue funcionando: la foto queda en el navegador
-- y el historial de precios sigue dentro de app_state.
-- service_role salta RLS y puede leer y escribir estas tablas.

-- Tampa puede usar las mismas tablas con market = 'tampa'.
