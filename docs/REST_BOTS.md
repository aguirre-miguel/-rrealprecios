# Bots REST de PreciosPro

La fila `app_state` pesa cerca de 1 MB. Cada lectura completa cuenta contra el límite de egress de Supabase.

## Lectura

1. Primero pide solo la marca de cambio:

```
GET /rest/v1/app_state?id=eq.main&select=updated_at
```

Tampa usa `id=eq.tampa`.

2. Si `updated_at` es igual al de la corrida anterior, no bajes `data`.

3. Si cambió, pide solo lo que el bot necesita:

```
GET /rest/v1/app_state?id=eq.main&select=data->precios_edits_v1
```

4. Baja la fila completa solo si de verdad cambió y el bot necesita todo el objeto. Como máximo una lectura completa por corrida.

## Escritura

1. Lee `updated_at`.
2. Escribe con un PATCH condicionado a esa marca, y manda un `updated_at` nuevo:

```
PATCH /rest/v1/app_state?id=eq.main&updated_at=eq.MARCA_LEIDA
Prefer: return=minimal, count=exact
```

3. Si el conteo es 0, otro proceso escribió en medio. Vuelve a leer y mezcla. No hagas upsert a ciegas.
4. Si no viene `Content-Range`, la escritura no está confirmada. Vuelve a leer `updated_at` antes de darla por buena.

Usa `Prefer: return=minimal`. No pidas que la fila de 1 MB vuelva en la respuesta.

Si el bot reemplaza `data` entero, puede borrar llaves que la app acaba de guardar. Mezcla las llaves que cambia.

El bot tiene que mandar `updated_at` en el cuerpo. Si no lo manda, o manda la misma marca, el trigger de `supabase/app_state_updated_at_trigger.sql` pone la hora actual. Sin ese cambio de marca, la app cree que la fila no se movió.

## Qué no hacer

- No consultes `select=data` en un ciclo corto.
- No vuelvas a leer la fila justo después de tu propia escritura. Usa la marca `updated_at` que enviaste.
- No leas `app_snapshots` con la llave anon: esa tabla no permite lectura anon.
