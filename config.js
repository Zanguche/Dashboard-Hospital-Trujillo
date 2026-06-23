// ============================================================
//  CONFIGURACIÓN — edita SOLO este archivo
// ============================================================
// 1) Reemplaza estos dos valores con los de tu proyecto Supabase
//    (Settings → API → Project URL  y  Project API keys → anon public).
// 2) La clave "anon" es PÚBLICA y de solo lectura: es seguro publicarla
//    SIEMPRE que tengas activada la política RLS de solo-SELECT
//    (ver supabase/schema.sql).
// 3) TABLA = nombre exacto de la tabla que sincronizas desde Google Sheets.

window.DASHBOARD_CONFIG = {
  SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
  SUPABASE_ANON_KEY: "TU_CLAVE_ANON_PUBLICA",
  TABLA: "validacion_eett",

  // Metadatos que se muestran en el encabezado
  TITULO: "Validación de EETT — RUHA",
  SUBTITULO: "Seguimiento de revisión de especificaciones técnicas",
};
