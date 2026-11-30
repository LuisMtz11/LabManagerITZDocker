// Impresión genérica de reportes (inventario, movimientos, mantenimiento…)
// con el mismo diseño que el PDF que genera el backend.
 
// Escapa texto para insertarlo de forma segura en el HTML de impresión
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
 
const BLUE_DARK   = '#1e3a8a';
const BLUE_MID    = '#2563eb';
const GRAY_ROW    = '#f8fafc';
const GRAY_BORDER = '#e2e8f0';
const TEXT_DARK   = '#1e293b';
const TEXT_MID    = '#475569';
const TEXT_LIGHT  = '#94a3b8';
 
// Color de la celda de estado (mismo criterio que la columna Estado del Excel)
const VERDE = { fg: '#15803d', bg: '#f0fdf4' };
const AMBAR = { fg: '#b45309', bg: '#fefce8' };
const ROJO  = { fg: '#b91c1c', bg: '#fef2f2' };
const AZUL  = { fg: '#1d4ed8', bg: '#eff6ff' };
const GRIS  = { fg: '#475569', bg: '#f1f5f9' };
 
const ESTADO = {
  Activo: VERDE, Resuelto: VERDE, Aprobada: VERDE, Devuelto: VERDE,
  Pendiente: AMBAR, 'En mantenimiento': AMBAR,
  'En proceso': AZUL, 'En Evento': AZUL,
  Baja: ROJO, Extraviado: ROJO, Rechazada: ROJO, Vencido: ROJO,
  Cancelado: GRIS, Inactivo: GRIS,
};
 
// Da formato legible a fechas ISO que llegan del backend; el resto se deja igual.
// Devuelve null para valores vacíos (el que llama decide qué mostrar).
export const formatearCelda = (v) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
      const d = new Date(v);
      if (!isNaN(d.getTime())) {
        // Las columnas de tipo fecha llegan a medianoche: se muestran sin hora
        return d.getHours() === 0 && d.getMinutes() === 0
          ? d.toLocaleDateString('es-MX')
          : d.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
      }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      return new Date(`${v}T00:00:00`).toLocaleDateString('es-MX');
    }
  }
  return v;
};
 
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
 
  .params { margin: 12px 0 10px; color: ${TEXT_MID}; font-size: 7.5pt; }
  .params strong { display: block; margin-bottom: 3px; }
  .params div { margin-left: 10px; }
 
  table { width: 100%; border-collapse: collapse; border: 1px solid ${GRAY_BORDER}; }
  thead { display: table-header-group; }
  thead th {
    background: ${BLUE_MID}; color: #fff; text-align: left;
    font-size: 7.5pt; font-weight: 700; padding: 7px 6px;
  }
  tbody tr { page-break-inside: avoid; }
  tbody tr:nth-child(odd) td  { background: ${GRAY_ROW}; }
  tbody tr:nth-child(even) td { background: #fff; }
  td { padding: 6px; vertical-align: top; border-bottom: 1px solid ${GRAY_BORDER}; overflow-wrap: anywhere; font-size: 7.5pt; }
  td.estado { font-weight: 700; text-align: center; }
  .nada { color: #cbd5e1; }
 
  .pie {
    margin-top: 16px; background: #f1f5f9; border-top: 1px solid ${GRAY_BORDER};
    padding: 9px 11mm; display: flex; justify-content: space-between;
    color: ${TEXT_LIGHT}; font-size: 7pt;
  }
`;
 
// Imprime un reporte en una ventana nueva.
//   datos:   { title, subtitle, params: string[], headers: string[], rows: object[] }
//   ventana: (opcional) ventana ya abierta. Conviene abrirla en el clic, antes de pedir los datos,
//            porque los navegadores bloquean ventanas que se abren después de una espera.
// Devuelve false si el navegador bloqueó la ventana emergente.
export function imprimirReporte({ title, subtitle = '', params = [], headers, rows }, ventana) {
  const w = ventana || window.open('', '_blank', 'width=1000,height=700');
  if (!w) return false;
 
  const ahora = new Date().toLocaleString('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
 
  const todosParams = [...params, `Total de registros: ${rows.length}`]
    .map((p) => `<div>• ${esc(p)}</div>`).join('');
 
  const encabezado = headers.map((h) => `<th>${esc(h)}</th>`).join('');
 
  const filas = rows.map((row) => {
    const celdas = headers.map((h) => {
      const valor = formatearCelda(row[h]);
      if (valor === null) return '<td class="nada">—</td>';
      if (String(h).toLowerCase() === 'estado') {
        const c = ESTADO[valor] || null;
        if (c) return `<td class="estado" style="color:${c.fg};background:${c.bg}">${esc(valor)}</td>`;
      }
      return `<td>${esc(valor)}</td>`;
    }).join('');
    return `<tr>${celdas}</tr>`;
  }).join('');
 
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${esc(title)}</title>
  <style>${CSS}</style>
</head>
<body>
  <div class="doc">
    <div class="banda">
      <div class="banda-izq">
        <div class="logo">L</div>
        <div>
          <div class="b-titulo">Laboratorio de Cómputo</div>
          <div class="b-sub1">${esc(title)}</div>
          ${subtitle ? `<div class="b-sub2">${esc(subtitle)}</div>` : ''}
        </div>
      </div>
      <div class="b-fecha">Generado: ${esc(ahora)}</div>
    </div>
 
    <div class="contenido">
      <div class="params"><strong>Parámetros:</strong>${todosParams}</div>
      <table>
        <thead><tr>${encabezado}</tr></thead>
        <tbody>${filas}</tbody>
      </table>
    </div>
 
    <div class="pie">
      <span>Instituto Tecnológico de Zacatepec · ISC · Laboratorio de Cómputo</span>
      <span>${esc(title)} · ${esc(ahora)}</span>
    </div>
  </div>
</body>
</html>`;
 
  w.document.open();
  w.document.write(html);
  w.document.close();
  // Pequeña espera para que el navegador termine de pintar antes de imprimir
  setTimeout(() => { w.focus(); w.print(); }, 300);
  return true;
}