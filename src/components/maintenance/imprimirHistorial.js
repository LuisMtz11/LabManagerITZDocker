import { formatearFecha, formatearFechaHora, textoCambio } from './Constantes';
 


// Escapa texto para insertarlo de forma segura en el HTML de impresión
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
 
// Misma paleta que el PDF y el Excel que genera el backend (reportesC.js)
const BLUE_DARK   = '#1e3a8a';
const BLUE_MID    = '#2563eb';
const GRAY_ROW    = '#f8fafc';
const GRAY_BORDER = '#e2e8f0';
const TEXT_DARK   = '#1e293b';
const TEXT_MID    = '#475569';
const TEXT_LIGHT  = '#94a3b8';
 
// Color del texto y relleno de la celda de estado (mismo criterio que la columna Estado del Excel)
const VERDE = { fg: '#15803d', bg: '#f0fdf4' };
const AMBAR = { fg: '#b45309', bg: '#fefce8' };
const ROJO  = { fg: '#b91c1c', bg: '#fef2f2' };
const AZUL  = { fg: '#1d4ed8', bg: '#eff6ff' };
const GRIS  = { fg: '#475569', bg: '#f1f5f9' };
 
const ESTADO = {
  Activo: VERDE, Resuelto: VERDE,
  Pendiente: AMBAR, 'En mantenimiento': AMBAR,
  'En proceso': AZUL, 'En Evento': AZUL,
  Baja: ROJO, Extraviado: ROJO,
  Cancelado: GRIS, Inactivo: GRIS,
};
 
const TIPO_COLOR = { Correctivo: '#b91c1c', Preventivo: '#1d4ed8', Software: '#b45309' };
 
const colorEstado = (e) => ESTADO[e] || GRIS;
 
const CSS = `
  @page { size: A4 landscape; margin: 12mm 0 14mm; }
  @page :first { margin-top: 0; }
  @page { @bottom-right { content: "Página " counter(page) " de " counter(pages); font-size: 8px; color: ${TEXT_LIGHT}; margin-right: 11mm; } }
  * { box-sizing: border-box; }
  body {
    margin: 0; color: ${TEXT_DARK}; font-size: 8pt; line-height: 1.4;
    font-family: Helvetica, Arial, sans-serif;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  @media screen {
    body { background: #f1f5f9; padding: 20px 0; }
    .doc { max-width: 1060px; margin: 0 auto; background: #fff; box-shadow: 0 1px 6px rgba(0,0,0,.12); }
  }
 
  /* Banda superior */
  .banda { background: ${BLUE_DARK}; height: 72px; padding: 0 11mm; display: flex; align-items: center; justify-content: space-between; }
  .banda-izq { display: flex; align-items: center; gap: 12px; }
  .logo {
    width: 40px; height: 40px; border-radius: 6px; background: ${BLUE_MID};
    color: #fff; font-size: 22px; font-weight: 700; display: flex; align-items: center; justify-content: center;
  }
  .b-titulo { color: #fff; font-size: 16px; font-weight: 700; }
  .b-sub1 { color: #93c5fd; font-size: 9px; margin-top: 3px; }
  .b-sub2 { color: #bfdbfe; font-size: 8px; margin-top: 2px; }
  .b-fecha { color: #bfdbfe; font-size: 7px; align-self: flex-end; margin-bottom: 12px; text-align: right; }
 
  .contenido { padding: 0 11mm; }
 
  /* Parámetros */
  .params { margin: 12px 0 10px; color: ${TEXT_MID}; font-size: 7.5pt; }
  .params strong { display: block; margin-bottom: 3px; }
  .params div { margin-left: 10px; }
 
  /* Tabla */
  table { width: 100%; border-collapse: collapse; border: 1px solid ${GRAY_BORDER}; table-layout: fixed; }
  thead { display: table-header-group; }
  thead th {
    background: ${BLUE_MID}; color: #fff; text-align: left;
    font-size: 7.5pt; font-weight: 700; padding: 7px 6px;
  }
  tbody.rec { page-break-inside: avoid; }
  tbody.rec:nth-of-type(odd) td  { background: ${GRAY_ROW}; }
  tbody.rec:nth-of-type(even) td { background: #fff; }
  td { padding: 6px; vertical-align: top; border-bottom: 1px solid ${GRAY_BORDER}; word-wrap: break-word; overflow-wrap: anywhere; font-size: 7.5pt; }
  .tipo { font-weight: 700; }
  td.estado { font-weight: 700; text-align: center; }
 
  /* Fila de seguimiento */
  td.seg { padding: 4px 6px 8px 22px; border-bottom: 1px solid ${GRAY_BORDER}; }
  .seg-t { font-size: 6.5pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: ${TEXT_LIGHT}; margin-bottom: 3px; }
  .sline { margin-bottom: 2px; }
  .sf { color: ${TEXT_LIGHT}; }
  .su { color: ${TEXT_LIGHT}; }
 
  .vacio { text-align: center; color: ${TEXT_LIGHT}; padding: 24px 0; }
 
  /* Pie */
  .pie {
    margin-top: 16px; background: #f1f5f9; border-top: 1px solid ${GRAY_BORDER};
    padding: 9px 11mm; display: flex; justify-content: space-between;
    color: ${TEXT_LIGHT}; font-size: 7pt;
  }
`;
 
// Abre una ventana con el historial del equipo listo para imprimir o guardar como PDF.
// Devuelve false si el navegador bloqueó la ventana emergente.
export function imprimirHistorial(equipo, historial) {
  const w = window.open('', '_blank', 'width=1000,height=700');
  if (!w) return false;
 
  const ahora = new Date().toLocaleString('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
 
  const marcaModelo = `${equipo.marca ?? ''} ${equipo.modelo ?? ''}`.trim() || 'N/D';
 
  const parametros = [
    `Equipo: ${equipo.id_scomp}`,
    `Marca / Modelo: ${marcaModelo}`,
    `No. de serie: ${equipo.no_serie || 'N/D'}`,
    `Estado del equipo: ${equipo.estado}`,
    `Total de registros: ${historial.length}`,
  ].map((p) => `<div>• ${esc(p)}</div>`).join('');
 
  const filas = historial.map((r) => {
    const c = colorEstado(r.estado);
 
    const seguimiento = (r.seguimiento || []).map((s) => `
      <div class="sline">
        <span class="sf">${esc(formatearFechaHora(s.fecha))}</span> ·
        <strong style="color:${colorEstado(s.estado_nuevo).fg}">${esc(textoCambio(s))}</strong>
        ${s.nota ? `— ${esc(s.nota)}` : ''}
        ${s.usuario_nombre ? `<span class="su"> (${esc(s.usuario_nombre)})</span>` : ''}
      </div>`).join('');
 
    return `
      <tbody class="rec">
        <tr>
          <td>${esc(formatearFecha(r.fecha))}</td>
          <td class="tipo" style="color:${TIPO_COLOR[r.tipo] || TEXT_MID}">${esc(r.tipo)}</td>
          <td>${esc(r.problema || 'Sin descripción')}</td>
          <td>${esc(r.acciones || '—')}</td>
          <td class="estado" style="color:${c.fg};background:${c.bg}">${esc(r.estado)}</td>
          <td>${esc(r.responsable || 'No especificado')}</td>
          <td>${r.fecha_salida ? esc(formatearFecha(r.fecha_salida)) : '—'}</td>
        </tr>
        ${seguimiento ? `
        <tr>
          <td class="seg" colspan="7">
            <div class="seg-t">Seguimiento</div>
            ${seguimiento}
          </td>
        </tr>` : ''}
      </tbody>`;
  }).join('');
 
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Historial de mantenimiento - ${esc(equipo.id_scomp)}</title>
  <style>${CSS}</style>
</head>
<body>
  <div class="doc">
    <div class="banda">
      <div class="banda-izq">
        <div class="logo">L</div>
        <div>
          <div class="b-titulo">Laboratorio de Cómputo</div>
          <div class="b-sub1">Historial de Mantenimiento</div>
          <div class="b-sub2">Registro de reparaciones y servicios del equipo ${esc(equipo.id_scomp)}</div>
        </div>
      </div>
      <div class="b-fecha">Generado: ${esc(ahora)}</div>
    </div>
 
    <div class="contenido">
      <div class="params"><strong>Parámetros:</strong>${parametros}</div>
 
      <table>
        <colgroup>
          <col style="width:8%"><col style="width:8%"><col style="width:26%"><col style="width:26%">
          <col style="width:9%"><col style="width:15%"><col style="width:8%">
        </colgroup>
        <thead>
          <tr>
            <th>Fecha</th><th>Tipo</th><th>Problema</th><th>A realizar</th>
            <th style="text-align:center">Estado</th><th>Responsable</th><th>Salida</th>
          </tr>
        </thead>
        ${filas || `<tbody><tr><td colspan="7" class="vacio">No hay mantenimientos registrados para este equipo.</td></tr></tbody>`}
      </table>
    </div>
 
    <div class="pie">
      <span>Instituto Tecnológico de Zacatepec · ISC · Laboratorio de Cómputo</span>
      <span>${esc(equipo.id_scomp)} · ${esc(ahora)}</span>
    </div>
  </div>
</body>
</html>`;
 
  w.document.write(html);
  w.document.close();
  // Pequeña espera para que el navegador termine de pintar antes de imprimir
  setTimeout(() => { w.focus(); w.print(); }, 300);
  return true;
}
 