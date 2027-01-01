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

Usa `Prefer: return=minimal`. No pidas que la fila de 1 MB vuelva en la respuesta.

Si el bot reemplaza `data` entero, puede borrar llaves que la app acaba de guardar. Mezcla las llaves que cambia.

## Qué no hacer

- No consultes `select=data` en un ciclo corto.
- No vuelvas a leer la fila justo después de tu propia escritura. Usa la marca `updated_at` que enviaste.
- No leas `app_snapshots` con la llave anon: esa tabla no permite lectura anon.
