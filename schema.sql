-- ============================================================
--  ESQUEMA SUPABASE — Validación de EETT
--  Ejecutar en: Supabase → SQL Editor → New query → Run
-- ============================================================

-- 1) Tabla principal (refleja la hoja VALIDACION_EETT)
create table if not exists public.validacion_eett (
  item                      integer primary key,
  cod                       text,
  descripcion               text,
  tipo                      text,
  cant                      integer,
  prioridad_especialidad    text,
  nivel_prioridad           text,
  especialidad              text,
  equipos_interes           text,
  asignado                  text,
  estado                    text,
  submotivo                 text,
  severidad                 text,
  link_informe              text,
  propuesta                 text,
  estado_subsanacion        text,
  link_eett                 text,
  link_carpeta              text
);

-- 2) Índices útiles para los filtros del dashboard
create index if not exists idx_eett_estado on public.validacion_eett (estado);
create index if not exists idx_eett_tipo   on public.validacion_eett (tipo);
create index if not exists idx_eett_nivel  on public.validacion_eett (nivel_prioridad);

-- 3) Seguridad: activar RLS y permitir SOLO lectura pública (anon)
alter table public.validacion_eett enable row level security;

drop policy if exists "lectura publica eett" on public.validacion_eett;
create policy "lectura publica eett"
  on public.validacion_eett
  for select
  to anon
  using (true);

-- Nota: NO se crea ninguna política de INSERT/UPDATE/DELETE para anon.
-- La sincronización desde Google Sheets debe usar la service_role key
-- (server-side / Apps Script / conector), nunca la clave anon.
