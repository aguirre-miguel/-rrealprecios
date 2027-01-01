-- NO ejecutes este archivo si solo quieres crear las tablas de respaldo.
-- Para eso usa supabase/round2_backup_tables.sql, que deja entrar la llave anon.
-- Este archivo activa RLS y corta el acceso anon. Hazlo solo cuando Auth ya esté listo.
--
-- PreciosPro Atlanta — migración opcional de Supabase
-- No cambia las columnas de app_state (id, data, updated_at).
-- Las automatizaciones REST pueden seguir leyendo y escribiendo app_state
-- DESPUÉS de esta migración solo si usan la service_role key (en el servidor
-- de la automatización, nunca en el navegador) o un usuario de Auth.
--
-- Hasta que ejecutes este SQL, la app sigue funcionando con la llave anon
-- como hoy. No pegues la service_role en GitHub Pages ni en el chat.

-- 1) Historial de precios en tabla aparte (la app sigue guardando
--    precios_price_history_v1 dentro de app_state por compatibilidad).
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

-- 2) Foto diaria del mercado. Una fila por mercado y fecha.
create table if not exists public.app_snapshots (
  market text not null,
  snap_date date not null,
  product_count integer,
  history_count integer,
  data jsonb,
  created_at timestamptz not null default now(),
  primary key (market, snap_date)
);

-- 3) RLS: sin sesión, la llave anon ya no lee ni escribe.
alter table public.app_state enable row level security;
alter table public.price_history_events enable row level security;
alter table public.app_snapshots enable row level security;

drop policy if exists app_state_auth_all on public.app_state;
create policy app_state_auth_all on public.app_state
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists price_history_auth_all on public.price_history_events;
create policy price_history_auth_all on public.price_history_events
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists app_snapshots_auth_all on public.app_snapshots;
create policy app_snapshots_auth_all on public.app_snapshots
  for all
  to authenticated
  using (true)
  with check (true);

-- 4) Quitar acceso anon si existían políticas abiertas.
drop policy if exists app_state_anon_all on public.app_state;

-- service_role salta RLS. Úsala solo en las automatizaciones del servidor.
-- Crea usuarios en Authentication → Users (correo + contraseña) para Miguel
-- y para cualquier persona que use la web.

-- Tampa usa la misma tabla con id = 'tampa'. Si aplicas RLS, Tampa también
-- necesitará inicio de sesión o la service_role en sus automatizaciones.
