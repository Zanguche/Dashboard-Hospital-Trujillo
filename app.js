/* ============================================================
   app.js — Dashboard Validación EETT
   Lee una tabla de Supabase y calcula todos los indicadores
   en el navegador. Una sola fuente de verdad: la tabla.
   ============================================================ */

const CFG = window.DASHBOARD_CONFIG || {};
const $ = (sel) => document.querySelector(sel);

// Estados canónicos y su lenguaje de color
const ESTADOS = [
  { key: "conf", code: "V-CONF", etq: "Conforme",   color: "#1B9E5A" },
  { key: "obs",  code: "V-OBS",  etq: "Observado",   color: "#D98A00" },
  { key: "rech", code: "V-RECH", etq: "Rechazado",   color: "#D1495B" },
  { key: "pend", code: "V-PEND", etq: "Pendiente",   color: "#8A98A6" },
];

// Clasifica el texto de "estado" en una de las 4 categorías
function claseEstado(estado) {
  const e = (estado || "").toString().toUpperCase();
  if (e.includes("CONF")) return "conf";
  if (e.includes("OBS"))  return "obs";
  if (e.includes("RECH")) return "rech";
  return "pend"; // incluye V-PEND y vacíos
}

const num = (v) => (Number.isFinite(+v) ? +v : 0);
const pct = (n, d) => (d > 0 ? (n / d) * 100 : 0);
const fpct = (x) => `${x.toFixed(1)}%`;
const esInteres = (v) => /^s[ií]$/i.test((v || "").toString().trim());

let DATOS = [];

// ------------------------------------------------------------
//  Arranque
// ------------------------------------------------------------
init();

async function init() {
  $("#titulo") && ($("#titulo").textContent = CFG.TITULO || "Validación de EETT");
  $("#subtitulo") && ($("#subtitulo").textContent = CFG.SUBTITULO || "");

  if (!CFG.SUPABASE_URL || CFG.SUPABASE_URL.includes("TU-PROYECTO") ||
      !CFG.SUPABASE_ANON_KEY || CFG.SUPABASE_ANON_KEY.includes("TU_CLAVE")) {
    return mostrarError(
      "Falta configurar Supabase. Edita config.js con tu Project URL y tu clave anon pública."
    );
  }

  try {
    const { createClient } = window.supabase;
    const sb = createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

    // Traer todas las filas (rango amplio por si supera el límite por defecto)
    const { data, error } = await sb
      .from(CFG.TABLA || "validacion_eett")
      .select("*")
      .order("item", { ascending: true })
      .range(0, 9999);

    if (error) throw error;
    if (!data || data.length === 0) {
      return mostrarError("La tabla respondió, pero está vacía. Sincroniza datos desde Google Sheets.");
    }

    DATOS = data;
    render(DATOS);
  } catch (err) {
    console.error(err);
    mostrarError("No se pudo leer la tabla: " + (err.message || err) +
      ". Verifica el nombre de la tabla y la política RLS de lectura pública.");
  }
}

function mostrarError(msg) {
  const c = $("#estado-carga");
  c.classList.add("error");
  $("#estado-texto").textContent = msg;
}

// ------------------------------------------------------------
//  Render principal
// ------------------------------------------------------------
function render(filas) {
  $("#estado-carga").hidden = true;
  $("#app").hidden = false;

  const total = filas.length;
  const conteo = { conf: 0, obs: 0, rech: 0, pend: 0 };
  filas.forEach((f) => conteo[claseEstado(f.estado)]++);

  const concretadas = conteo.conf + conteo.obs + conteo.rech;
  const interes = filas.filter((f) => esInteres(f.equipos_interes)).length;

  // --- pulso del proyecto ---
  $("#kpi-total").textContent = total.toLocaleString("es-PE");
  pintarBarra(conteo, total);
  pintarLeyenda(conteo, total);

  // --- KPIs ---
  renderKPIs([
    { v: fpct(pct(concretadas, total)), l: "Avance", acento: "" },
    { v: fpct(pct(conteo.conf, total)), l: "Conformidad", acento: "conf" },
    { v: conteo.conf.toLocaleString("es-PE"), l: "Conformes", acento: "conf" },
    { v: conteo.obs.toLocaleString("es-PE"),  l: "Observados", acento: "obs" },
    { v: conteo.rech.toLocaleString("es-PE"), l: "Rechazados", acento: "rech" },
    { v: conteo.pend.toLocaleString("es-PE"), l: "Pendientes", acento: "pend" },
    { v: interes.toLocaleString("es-PE"), l: "Equipos de interés", acento: "" },
    { v: concretadas.toLocaleString("es-PE"), l: "Revisados", acento: "" },
  ]);

  // --- gráficos ---
  graficoEstado(conteo);
  graficoTipo(filas);

  // --- avance por dimensión ---
  tablaAvance("#tabla-nivel", agrupar(filas, "nivel_prioridad"));
  tablaAvance("#tabla-especialidad", agrupar(filas, "especialidad"));
  tablaRevisor("#tabla-revisor", filas);

  // --- detalle ---
  prepararFiltros(filas);
  renderDetalle(filas);

  // --- sellos ---
  const hoy = new Date().toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" });
  $("#sello-actualizado").textContent = "Consultado " + hoy;
  $("#pie-fuente").textContent = (CFG.TABLA || "validacion_eett") + " · " + total + " registros";
}

// ------------------------------------------------------------
//  Pulso del proyecto
// ------------------------------------------------------------
function pintarBarra(conteo, total) {
  const cont = $("#barra-estado");
  cont.innerHTML = "";
  ESTADOS.forEach((e) => {
    const w = pct(conteo[e.key], total);
    if (w <= 0) return;
    const seg = document.createElement("div");
    seg.className = "seg " + e.key;
    seg.style.width = w + "%";
    seg.title = `${e.etq}: ${conteo[e.key]} (${fpct(w)})`;
    cont.appendChild(seg);
  });
}

function pintarLeyenda(conteo, total) {
  const cont = $("#leyenda-estado");
  cont.innerHTML = "";
  ESTADOS.forEach((e) => {
    const item = document.createElement("div");
    item.className = "item";
    item.innerHTML =
      `<span class="punto" style="background:${e.color}"></span>` +
      `<b>${e.etq}</b> ${conteo[e.key]} ` +
      `<span class="pct">(${fpct(pct(conteo[e.key], total))})</span>`;
    cont.appendChild(item);
  });
}

// ------------------------------------------------------------
//  KPIs
// ------------------------------------------------------------
function renderKPIs(items) {
  const grid = $("#grid-kpis");
  grid.innerHTML = "";
  items.forEach((k) => {
    const el = document.createElement("div");
    el.className = "kpi" + (k.acento ? " acento-" + k.acento : "");
    el.innerHTML = `<div class="v">${k.v}</div><div class="l">${k.l}</div>`;
    grid.appendChild(el);
  });
}

// ------------------------------------------------------------
//  Agrupaciones
// ------------------------------------------------------------
function agrupar(filas, campo) {
  const mapa = new Map();
  filas.forEach((f) => {
    const clave = (f[campo] || "—").toString().trim() || "—";
    if (!mapa.has(clave)) mapa.set(clave, { total: 0, concretadas: 0 });
    const g = mapa.get(clave);
    g.total++;
    if (claseEstado(f.estado) !== "pend") g.concretadas++;
  });
  return [...mapa.entries()]
    .map(([k, v]) => ({ etq: k, ...v, avance: pct(v.concretadas, v.total) }))
    .sort((a, b) => b.total - a.total);
}

function tablaAvance(sel, grupos) {
  const cont = $(sel);
  cont.innerHTML = "";
  grupos.forEach((g) => {
    const fila = document.createElement("div");
    fila.className = "fila";
    fila.innerHTML =
      `<span class="etq">${g.etq}</span>` +
      `<span class="cifra">${g.concretadas}/${g.total} · ${fpct(g.avance)}</span>` +
      `<span class="barra"><i style="width:${g.avance}%"></i></span>`;
    cont.appendChild(fila);
  });
}

function tablaRevisor(sel, filas) {
  const mapa = new Map();
  filas.forEach((f) => {
    const r = (f.asignado || "").toString().trim();
    if (!r) return; // solo equipos asignados
    if (!mapa.has(r)) mapa.set(r, { total: 0, concretadas: 0 });
    const g = mapa.get(r);
    g.total++;
    if (claseEstado(f.estado) !== "pend") g.concretadas++;
  });
  const grupos = [...mapa.entries()]
    .map(([k, v]) => ({ etq: k, ...v, avance: pct(v.concretadas, v.total) }))
    .sort((a, b) => b.total - a.total);

  const cont = $(sel);
  cont.innerHTML = "";
  if (grupos.length === 0) {
    cont.innerHTML = '<p class="cifra">Aún no hay equipos asignados a un revisor.</p>';
    return;
  }
  grupos.forEach((g) => {
    const fila = document.createElement("div");
    fila.className = "fila";
    fila.innerHTML =
      `<span class="etq">${g.etq}</span>` +
      `<span class="cifra">${g.concretadas}/${g.total} asignadas</span>` +
      `<span class="barra"><i style="width:${g.avance}%"></i></span>`;
    cont.appendChild(fila);
  });
}

// ------------------------------------------------------------
//  Gráficos (Chart.js)
// ------------------------------------------------------------
let chEstado, chTipo;

function graficoEstado(conteo) {
  const ctx = $("#g-estado");
  if (chEstado) chEstado.destroy();
  chEstado = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ESTADOS.map((e) => e.etq),
      datasets: [{
        data: ESTADOS.map((e) => conteo[e.key]),
        backgroundColor: ESTADOS.map((e) => e.color),
        borderWidth: 2,
        borderColor: "#fff",
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: "62%",
      plugins: {
        legend: { position: "bottom", labels: { font: { family: "JetBrains Mono", size: 11 }, padding: 14, usePointStyle: true } },
      },
    },
  });
}

function graficoTipo(filas) {
  const mapa = new Map();
  filas.forEach((f) => {
    const t = (f.tipo || "—").toString().trim() || "—";
    mapa.set(t, (mapa.get(t) || 0) + 1);
  });
  const arr = [...mapa.entries()].sort((a, b) => b[1] - a[1]);

  const ctx = $("#g-tipo");
  if (chTipo) chTipo.destroy();
  chTipo = new Chart(ctx, {
    type: "bar",
    data: {
      labels: arr.map((x) => x[0]),
      datasets: [{ data: arr.map((x) => x[1]), backgroundColor: "#0E7C86", borderRadius: 6, maxBarThickness: 38 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: "JetBrains Mono", size: 11 } } },
        y: { grid: { color: "#EDF0F3" }, ticks: { font: { family: "JetBrains Mono", size: 11 } }, beginAtZero: true },
      },
    },
  });
}

// ------------------------------------------------------------
//  Detalle filtrable
// ------------------------------------------------------------
function prepararFiltros(filas) {
  llenarSelect("#f-estado", "Todos los estados", unicos(filas, "estado"));
  llenarSelect("#f-tipo", "Todos los tipos", unicos(filas, "tipo"));
  llenarSelect("#f-nivel", "Todos los niveles", unicos(filas, "nivel_prioridad"));

  ["#f-busqueda", "#f-estado", "#f-tipo", "#f-nivel"].forEach((s) =>
    $(s).addEventListener("input", aplicarFiltros)
  );
}

function unicos(filas, campo) {
  return [...new Set(filas.map((f) => (f[campo] || "").toString().trim()).filter(Boolean))].sort();
}

function llenarSelect(sel, etqTodos, valores) {
  const el = $(sel);
  el.innerHTML = `<option value="">${etqTodos}</option>` +
    valores.map((v) => `<option value="${v}">${v}</option>`).join("");
}

function aplicarFiltros() {
  const q = $("#f-busqueda").value.toLowerCase().trim();
  const fe = $("#f-estado").value, ft = $("#f-tipo").value, fn = $("#f-nivel").value;
  const filtradas = DATOS.filter((f) => {
    if (fe && (f.estado || "") !== fe) return false;
    if (ft && (f.tipo || "") !== ft) return false;
    if (fn && (f.nivel_prioridad || "") !== fn) return false;
    if (q) {
      const txt = `${f.cod || ""} ${f.descripcion || ""}`.toLowerCase();
      if (!txt.includes(q)) return false;
    }
    return true;
  });
  renderDetalle(filtradas);
}

function renderDetalle(filas) {
  const tb = $("#cuerpo-detalle");
  tb.innerHTML = "";
  const frag = document.createDocumentFragment();

  filas.forEach((f) => {
    const cl = claseEstado(f.estado);
    const tr = document.createElement("tr");
    const linkOK = f.link_eett && /^https?:\/\//.test(f.link_eett);
    tr.innerHTML =
      `<td class="cod">${esc(f.cod)}</td>` +
      `<td class="desc">${esc(f.descripcion)}</td>` +
      `<td><span class="tipo-chip">${esc(f.tipo)}</span></td>` +
      `<td class="num">${num(f.cant) || ""}</td>` +
      `<td>${esc(f.nivel_prioridad)}</td>` +
      `<td>${esc(f.especialidad)}</td>` +
      `<td>${esc(f.asignado) || "—"}</td>` +
      `<td><span class="chip ${cl}">${esc(f.estado) || "V-PEND"}</span></td>` +
      `<td>${linkOK
        ? `<a class="link-eett" href="${f.link_eett}" target="_blank" rel="noopener">Ver ↗</a>`
        : `<span class="link-eett no">—</span>`}</td>`;
    frag.appendChild(tr);
  });

  tb.appendChild(frag);
  $("#conteo-filas").textContent = `${filas.length} de ${DATOS.length} equipos`;
}

function esc(v) {
  return (v == null ? "" : String(v))
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
