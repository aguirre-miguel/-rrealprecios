-- PreciosPro: si un bot escribe app_state y no manda updated_at,
-- o manda la misma marca que ya tenía, el trigger pone la hora actual.
-- Si el cliente manda una marca más nueva, se conserva.
--
-- Cómo ejecutarlo:
-- 1. Supabase → SQL Editor.
-- 2. Pegar este archivo y pulsar Run.
-- 3. No pegar llaves.
--
-- No cambia las columnas id, data, updated_at.
-- Las automatizaciones pueden seguir escribiendo la fila id=main.

create or replace function public.app_state_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  if new.updated_at is null then
    new.updated_at = now();
  elsif tg_op = 'UPDATE' and new.updated_at is not distinct from old.updated_at then
    new.updated_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists app_state_touch_updated_at on public.app_state;
create trigger app_state_touch_updated_at
before insert or update on public.app_state
for each row
execute function public.app_state_touch_updated_at();
