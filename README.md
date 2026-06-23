# Dashboard — Validación de EETT (RUHA)

Panel web **público y de solo lectura** que muestra el avance de validación de las
especificaciones técnicas (EETT) de equipamiento hospitalario.

**Flujo:** Google Sheets → Supabase → Vercel (esta web).

La página lee una sola tabla de Supabase y calcula en el navegador todos los
indicadores del dashboard (avance, conformidad, hallazgos, avance por tipo /
nivel / especialidad / revisor, y el detalle filtrable). Tu **única fuente de
verdad** es esa tabla; el resto se deriva solo.

```
.
├── index.html        Página del dashboard
├── styles.css        Estilos
├── app.js            Lógica: conexión Supabase + cálculo de KPIs
├── config.js         ← lo único que editas (URL + clave anon + nombre de tabla)
├── vercel.json       Configuración de despliegue
└── supabase/
    ├── schema.sql            Crea la tabla + política de lectura pública (RLS)
    └── sync-google-sheets.gs Script para sincronizar la hoja automáticamente
```

---

## Paso 1 — Crear la tabla en Supabase

1. Entra a [supabase.com](https://supabase.com) → tu proyecto (o crea uno).
2. Menú **SQL Editor → New query**.
3. Pega el contenido de **`supabase/schema.sql`** y pulsa **Run**.

Esto crea la tabla `validacion_eett` y activa **RLS** con una política que permite
**solo lectura (SELECT)** al rol público `anon`. Nadie podrá modificar datos desde la web.

## Paso 2 — Cargar los datos de tu Google Sheet

Tienes dos caminos:

**A) Manual (rápido, para empezar)**
- En Google Sheets: hoja `VALIDACION_EETT` → **Archivo → Descargar → CSV**.
- En Supabase: **Table Editor → validacion_eett → Insert → Import data from CSV**.
- Ajusta los nombres de columna al importar para que coincidan con la tabla.

**B) Automático (recomendado, se mantiene actualizado)**
- Abre tu Google Sheet → **Extensiones → Apps Script**.
- Pega **`supabase/sync-google-sheets.gs`**, completa las 3 constantes
  (usa la clave **service_role**, que es privada) y ejecuta `sincronizar()` una vez.
- En **Activadores (reloj)** programa una ejecución por tiempo (p. ej. cada hora).

> La clave **service_role** solo vive dentro de Apps Script (servidor de Google).
> La web pública nunca la usa.

## Paso 3 — Configurar la web

Edita **`config.js`**:

```js
window.DASHBOARD_CONFIG = {
  SUPABASE_URL: "https://xxxx.supabase.co",   // Settings → API → Project URL
  SUPABASE_ANON_KEY: "eyJhbGciOi...",         // Settings → API → anon public
  TABLA: "validacion_eett",
  TITULO: "Validación de EETT — RUHA",
  SUBTITULO: "Seguimiento de revisión de especificaciones técnicas",
};
```

La clave **anon** es pública por diseño y es seguro publicarla mientras la tabla
tenga la política de solo-lectura del Paso 1.

## Paso 4 — Subir a GitHub

```bash
git init
git add .
git commit -m "Dashboard de validación de EETT"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
git push -u origin main
```

## Paso 5 — Publicar en Vercel

1. Entra a [vercel.com](https://vercel.com) → **Add New → Project**.
2. Importa tu repositorio de GitHub.
3. **Framework Preset:** `Other`. No hay paso de build (es sitio estático).
4. **Deploy**. En menos de un minuto tendrás una URL pública del dashboard.

Cada vez que hagas `git push`, Vercel volverá a publicar automáticamente.

---

## Cómo se calculan los indicadores

| Indicador            | Cálculo |
|----------------------|---------|
| Avance (%)           | (Conforme + Observado + Rechazado) / Total |
| Conformidad (%)      | Conforme / Total |
| Revisados            | Estado distinto de `V-PEND` |
| Equipos de interés   | Columna `equipos_interes` = `SÍ` |
| Avance por nivel / especialidad / revisor | Revisados / Total dentro de cada grupo |

El estado se clasifica buscando el texto `CONF`, `OBS`, `RECH` o `PEND` en la
columna `estado`, así que tolera variantes menores de escritura.

## Notas

- Si ves “Falta configurar Supabase”, no editaste `config.js`.
- Si ves “No se pudo leer la tabla”, revisa el nombre de la tabla y que la
  política RLS de lectura pública esté creada (Paso 1).
- Datos sensibles: este panel es público. Publica solo lo que pueda verse
  abiertamente, o protege la URL de Vercel con contraseña (Vercel → Project →
  Settings → Deployment Protection).
