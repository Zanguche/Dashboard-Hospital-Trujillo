/**
 * sync-google-sheets.gs
 * ------------------------------------------------------------
 * Sincroniza la hoja "VALIDACION_EETT" con la tabla de Supabase.
 *
 * Cómo usar:
 *   1. Abre tu Google Sheet → Extensiones → Apps Script.
 *   2. Pega este archivo y completa las 3 constantes de abajo.
 *      Usa la clave SERVICE_ROLE (Supabase → Settings → API),
 *      NUNCA la clave anon, porque esta escribe en la tabla.
 *   3. Ejecuta sincronizar() una vez (autoriza permisos).
 *   4. Activadores (reloj) → añade un activador por tiempo
 *      (p. ej. cada hora) apuntando a sincronizar().
 * ------------------------------------------------------------
 */

const SUPABASE_URL  = "https://TU-PROYECTO.supabase.co";
const SERVICE_ROLE  = "TU_CLAVE_SERVICE_ROLE";   // privada, no compartir
const TABLA         = "validacion_eett";
const HOJA          = "VALIDACION_EETT";

// Mapeo: encabezado en la hoja -> columna en Supabase
const MAPA = {
  "ITEM": "item",
  "COD": "cod",
  "DESCRIPCION": "descripcion",
  "TIPO": "tipo",
  "CANT": "cant",
  "PRIORIDAD_ESPECIALIDAD": "prioridad_especialidad",
  "NIVEL PRIORIDAD": "nivel_prioridad",
  "ESPECIALIDAD INVOLUCRADA": "especialidad",
  "EQUIPOS_DE_INTERES": "equipos_interes",
  "ASIGNADO": "asignado",
  "ESTADO": "estado",
  "submotivo": "submotivo",
  "SEVERIDAD DE OBS": "severidad",
  "LINK INFORME": "link_informe",
  "PROPUESTA": "propuesta",
  "ESTADO SUBSANACION": "estado_subsanacion",
  "LINK EETT": "link_eett",
  "LINK CARPETA": "link_carpeta",
};

function sincronizar() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
  if (!hoja) throw new Error("No se encontró la hoja " + HOJA);

  const valores = hoja.getDataRange().getValues();
  // La fila de encabezados reales está en la 2.ª fila (índice 1) de esta hoja.
  const encabezados = valores[1].map((h) => String(h).trim());
  const filas = valores.slice(2);

  const registros = filas
    .map((fila) => {
      const obj = {};
      encabezados.forEach((h, i) => {
        const col = MAPA[h];
        if (!col) return;
        let val = fila[i];
        if (col === "item" || col === "cant") val = val === "" ? null : Number(val);
        else val = val === "" ? null : String(val).trim();
        obj[col] = val;
      });
      return obj;
    })
    .filter((r) => r.item != null); // descarta filas sin ITEM

  // Upsert por lotes a la API REST de Supabase
  const url = `${SUPABASE_URL}/rest/v1/${TABLA}?on_conflict=item`;
  const lote = 500;
  for (let i = 0; i < registros.length; i += lote) {
    const trozo = registros.slice(i, i + lote);
    const resp = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: {
        apikey: SERVICE_ROLE,
        Authorization: "Bearer " + SERVICE_ROLE,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      payload: JSON.stringify(trozo),
      muteHttpExceptions: true,
    });
    if (resp.getResponseCode() >= 300) {
      throw new Error("Error Supabase: " + resp.getResponseCode() + " " + resp.getContentText());
    }
  }

  Logger.log("Sincronizados %s registros.", registros.length);
}
