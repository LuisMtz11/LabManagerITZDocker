const PDFDocument = require('pdfkit');
const ExcelJS     = require('exceljs');
const ReportesM   = require('../models/reportesM');

/* ══════════════════════════════════════════════════
   Paleta / constantes visuales
   ══════════════════════════════════════════════════ */
const BLUE_DARK  = '#1e3a8a';
const BLUE_MID   = '#2563eb';
const BLUE_LIGHT = '#dbeafe';
const GRAY_ROW   = '#f8fafc';
const GRAY_BORDER = '#e2e8f0';
const TEXT_DARK   = '#1e293b';
const TEXT_MID    = '#475569';
const TEXT_LIGHT  = '#94a3b8';

/* ══════════════════════════════════════════════════
   Config de cada tipo de reporte
   ══════════════════════════════════════════════════ */
const TIPOS = {
  inventario: {
    title:    'Reporte de Inventario',
    subtitle: 'Estado actual de todos los equipos registrados',
    getData:  (q) => ReportesM.getInventario(q),
    layout:   'landscape',
  },
  movimientos: {
    title:    'Bitácora de Movimientos',
    subtitle: 'Registro de traslados entre áreas',
    getData:  (q) => ReportesM.getMovimientos(q),
    layout:   'landscape',
  },
  mantenimiento: {
    title:    'Historial de Mantenimiento',
    subtitle: 'Registro de reparaciones y servicios',
    getData:  (q) => ReportesM.getMantenimiento(q),
    layout:   'landscape',
  },
};

/* ══════════════════════════════════════════════════
   Helpers de dibujo
   ══════════════════════════════════════════════════ */

/** Dibuja el header superior del PDF */
const drawHeader = (doc, title, subtitle, params) => {
  const W = doc.page.width;

  // Banda azul
  doc.rect(0, 0, W, 72).fill(BLUE_DARK);

  // Logo cuadrado
  doc.roundedRect(32, 16, 40, 40, 6).fill(BLUE_MID);
  doc.fillColor('white').fontSize(22).font('Helvetica-Bold').text('L', 44, 24, { lineBreak: false });

  // Título + subtítulo
  doc.fillColor('white').fontSize(16).font('Helvetica-Bold').text('Laboratorio de Cómputo', 82, 18, { lineBreak: false });
  doc.fillColor('#93c5fd').fontSize(9).font('Helvetica').text(title, 82, 38, { lineBreak: false });
  doc.fillColor('#bfdbfe').fontSize(8).text(subtitle, 82, 52, { lineBreak: false });

  // Fecha generación (derecha)
  const now = new Date().toLocaleString('es-MX', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  doc.fillColor('#bfdbfe').fontSize(7).text(`Generado: ${now}`, W - 200, 54, {
    width: 168, align: 'right', lineBreak: false,
  });

  // Parámetros del reporte
  let y = 84;
  if (params.length > 0) {
    doc.fillColor(TEXT_MID).fontSize(7.5).font('Helvetica-Bold').text('Parámetros:', 32, y);
    y += 12;
    params.forEach(p => {
      doc.fillColor(TEXT_MID).font('Helvetica').fontSize(7.5).text(`• ${p}`, 42, y, { lineBreak: false });
      y += 11;
    });
  }

  return y + 8; // posición Y donde empieza la tabla
};

/** Dibuja el footer con número de página */
const drawFooter = (doc) => {
  const W = doc.page.width;
  const H = doc.page.height;
  doc.rect(0, H - 28, W, 28).fill('#f1f5f9');
  doc.moveTo(0, H - 28).lineTo(W, H - 28).strokeColor(GRAY_BORDER).lineWidth(0.5).stroke();
  doc.fillColor(TEXT_LIGHT).fontSize(7).font('Helvetica')
     .text('Instituto Tecnológico de Zacatepec · ISC · Laboratorio de Cómputo', 32, H - 18, { lineBreak: false });
  doc.fillColor(TEXT_LIGHT).fontSize(7)
     .text(`Página ${doc.bufferedPageRange().count}`, W - 90, H - 18, { lineBreak: false });
};

/**
 * Dibuja una tabla completa con encabezados y filas.
 * Maneja saltos de página automáticamente.
 */
const drawTable = (doc, headers, rows, startY) => {
  const MARGIN   = 32;
  const W        = doc.page.width - MARGIN * 2;
  const ROW_H    = 18;
  const HEAD_H   = 22;
  const FOOTER_H = 36;

  // Calcular anchos de columna (proporcional al contenido)
  const colWeights = headers.map(h => Math.max(h.length, 8));
  const totalW     = colWeights.reduce((a, b) => a + b, 0);
  const colWidths  = colWeights.map(w => (w / totalW) * W);

  let y = startY;

  // ── Función local: dibujar fila de encabezado ──
  const drawHeaderRow = (yPos) => {
    doc.rect(MARGIN, yPos, W, HEAD_H).fill(BLUE_MID);
    let x = MARGIN;
    headers.forEach((h, i) => {
      doc.fillColor('white').fontSize(7.5).font('Helvetica-Bold')
         .text(h, x + 4, yPos + 7, { width: colWidths[i] - 8, ellipsis: true, lineBreak: false });
      x += colWidths[i];
    });
    return yPos + HEAD_H;
  };

  y = drawHeaderRow(y);

  // ── Filas de datos ──
  rows.forEach((row, rowIdx) => {
    // Salto de página
    if (y + ROW_H > doc.page.height - FOOTER_H) {
      drawFooter(doc);
      doc.addPage();
      y = 40;
      y = drawHeaderRow(y);
    }

    // Fondo alternado
    const bg = rowIdx % 2 === 0 ? GRAY_ROW : '#ffffff';
    doc.rect(MARGIN, y, W, ROW_H).fill(bg);

    // Borde inferior sutil
    doc.moveTo(MARGIN, y + ROW_H).lineTo(MARGIN + W, y + ROW_H)
       .strokeColor(GRAY_BORDER).lineWidth(0.3).stroke();

    // Contenido de celdas
    const vals = Object.values(row);
    let x = MARGIN;
    vals.forEach((cell, i) => {
      const txt = cell !== null && cell !== undefined ? String(cell) : '—';
      doc.fillColor(TEXT_DARK).fontSize(7).font('Helvetica')
         .text(txt, x + 4, y + 5, { width: colWidths[i] - 8, ellipsis: true, lineBreak: false });
      x += colWidths[i];
    });

    y += ROW_H;
  });

  // Borde exterior de la tabla
  doc.rect(MARGIN, startY, W, y - startY)
     .strokeColor(GRAY_BORDER).lineWidth(0.5).stroke();

  return y;
};

/* ══════════════════════════════════════════════════
   Controladores
   ══════════════════════════════════════════════════ */

/** GET /reportes/preview — devuelve JSON para la previsualización en el frontend */
const getPreview = async (req, res) => {
  try {
    const { tipo, fecha_inicio, fecha_fin, estado, area_id } = req.query;
    const config = TIPOS[tipo];
    if (!config) return res.status(400).json({ error: 'Tipo de reporte inválido. Usa: inventario, movimientos, mantenimiento' });

    const data = await config.getData({ fecha_inicio, fecha_fin, estado, area_id });
    if (data.length === 0) {
  return res.status(404).json({ error: 'Sin datos para los filtros seleccionados' });
}
    const headers = data.length > 0 ? Object.keys(data[0]) : [];

    res.json({
      title:   config.title,
      headers,
      rows:    data,
      total:   data.length,
    });
  } catch (error) {
    console.error('Error en preview de reporte:', error);
    res.status(500).json({ error: 'Error al obtener datos del reporte' });
  }
};

/** GET /reportes/generate — genera y descarga el PDF */
const generatePDF = async (req, res) => {
  try {
    const { tipo, fecha_inicio, fecha_fin, estado, area_id } = req.query;
    const config = TIPOS[tipo];
    if (!config) return res.status(400).json({ error: 'Tipo de reporte inválido' });

    const data = await config.getData({ fecha_inicio, fecha_fin, estado, area_id });
    if (data.length === 0) {
      return res.status(404).json({ error: 'Sin datos para los filtros seleccionados' });
    }

    const headers = Object.keys(data[0]);
    const rows    = data;

    // Armar lista de parámetros legibles para el header del PDF
    const params = [];
    if (fecha_inicio) params.push(`Desde: ${new Date(fecha_inicio).toLocaleDateString('es-MX')}`);
    if (fecha_fin)    params.push(`Hasta: ${new Date(fecha_fin).toLocaleDateString('es-MX')}`);
    if (estado)       params.push(`Estado: ${estado}`);
    if (area_id)      params.push(`Área ID: ${area_id}`);
    params.push(`Total de registros: ${rows.length}`);

    // ── Crear documento PDF ──
    const doc = new PDFDocument({
      size:   'A4',
      layout: config.layout,
      margin: 32,
      info: {
        Title:    config.title,
        Author:   'Laboratorio de Cómputo',
        Creator:  'Laboratorio de Cómputo · ITZ',
      },
    });

    // Stream al response
    const filename = `${tipo}-${Date.now()}.pdf`;
    res.setHeader('Content-Type',        'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    doc.pipe(res);

    // Dibujar contenido
    const tableY = drawHeader(doc, config.title, config.subtitle, params);
    drawTable(doc, headers, rows, tableY);
    drawFooter(doc);

    doc.end();

  } catch (error) {
    console.error('Error generando PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Error al generar el PDF' });
    }
  }
};

/** GET /reportes/excel — genera y descarga el archivo .xlsx */
const generateExcel = async (req, res) => {
  try {
    const { tipo, fecha_inicio, fecha_fin, estado, area_id } = req.query;
    const config = TIPOS[tipo];
    if (!config) return res.status(400).json({ error: 'Tipo de reporte inválido' });

    const data = await config.getData({ fecha_inicio, fecha_fin, estado, area_id });
    if (data.length === 0) {
      return res.status(404).json({ error: 'Sin datos para los filtros seleccionados' });
    }

    const headers = Object.keys(data[0]);
    const ahora   = new Date();
    const fechaStr = ahora.toLocaleDateString('es-MX');

    /* ── Crear libro con ExcelJS ── */
    const wb = new ExcelJS.Workbook();
    wb.creator  = 'Laboratorio de Cómputo';
    wb.created  = ahora;
    wb.modified = ahora;

    /* ══ Hoja 1: Datos ══ */
    const ws = wb.addWorksheet(config.title.slice(0, 31), {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
      views: [{ state: 'frozen', ySplit: 3 }], // congela primeras 3 filas
    });

    /* — Fila 1: Título principal — */
    ws.mergeCells(1, 1, 1, headers.length);
    const titleCell = ws.getCell('A1');
    titleCell.value = `Laboratorio de Cómputo · ${config.title}`;
    titleCell.font  = { name: 'Calibri', bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
    titleCell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    ws.getRow(1).height = 32;

    /* — Fila 2: Parámetros — */
    ws.mergeCells(2, 1, 2, headers.length);
    const paramParts = [`Generado: ${fechaStr}`, `Total: ${data.length} registros`];
    if (fecha_inicio) paramParts.push(`Desde: ${fecha_inicio}`);
    if (fecha_fin)    paramParts.push(`Hasta: ${fecha_fin}`);
    if (estado)       paramParts.push(`Estado: ${estado}`);

    const paramCell = ws.getCell('A2');
    paramCell.value = paramParts.join('   ·   ');
    paramCell.font  = { name: 'Calibri', italic: true, size: 9, color: { argb: 'FF93C5FD' } };
    paramCell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    paramCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    ws.getRow(2).height = 18;

    /* — Fila 3: Encabezados de columna — */
    const headerRow = ws.getRow(3);
    headers.forEach((h, i) => {
      const cell    = headerRow.getCell(i + 1);
      cell.value    = h;
      cell.font     = { name: 'Calibri', bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
      cell.fill     = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: false };
      cell.border   = {
        bottom: { style: 'thin', color: { argb: 'FF1D4ED8' } },
        right:  { style: 'thin', color: { argb: 'FF1D4ED8' } },
      };
    });
    headerRow.height = 22;

    /* — Filas de datos — */
    data.forEach((row, rowIdx) => {
      const wsRow   = ws.addRow(Object.values(row));
      const isEven  = rowIdx % 2 === 0;
      const bgColor = isEven ? 'FFF8FAFC' : 'FFFFFFFF';

      wsRow.eachCell({ includeEmpty: true }, (cell, colIdx) => {
        cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
        cell.font      = { name: 'Calibri', size: 9, color: { argb: 'FF1E293B' } };
        cell.alignment = { vertical: 'middle', wrapText: false };
        cell.border    = {
          bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
          right:  { style: 'hair', color: { argb: 'FFE2E8F0' } },
        };

        // Colorear celda de "Estado" automáticamente
        const colHeader = headers[colIdx - 1];
        if (colHeader === 'Estado' || colHeader === 'estado') {
          const val = String(cell.value || '');
          if (val === 'Activo' || val === 'Resuelto' || val === 'Aprobada') {
            cell.font = { ...cell.font, color: { argb: 'FF15803D' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
          } else if (val === 'Pendiente' || val === 'Mantenimiento') {
            cell.font = { ...cell.font, color: { argb: 'FFB45309' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEFCE8' } };
          } else if (val === 'Baja' || val === 'Rechazada') {
            cell.font = { ...cell.font, color: { argb: 'FFB91C1C' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
          }
        }
      });
      wsRow.height = 18;
    });

    /* — Ancho automático de columnas — */
    ws.columns.forEach((col, i) => {
      const header  = headers[i] || '';
      const maxData = data.slice(0, 100).reduce((max, row) => {
        const val = Object.values(row)[i];
        return Math.max(max, String(val ?? '').length);
      }, 0);
      col.width = Math.min(Math.max(header.length, maxData) + 4, 40);
    });

    /* — Auto-filtro en los encabezados — */
    ws.autoFilter = {
      from: { row: 3, column: 1 },
      to:   { row: 3, column: headers.length },
    };

    /* ══ Hoja 2: Parámetros del reporte ══ */
    const wsMeta = wb.addWorksheet('Parámetros');
    wsMeta.columns = [{ width: 28 }, { width: 40 }];

    const metaHeader = wsMeta.addRow(['Parámetro', 'Valor']);
    metaHeader.eachCell(cell => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
      cell.alignment = { horizontal: 'left', indent: 1 };
    });
    metaHeader.height = 20;

    const metaData = [
      ['Tipo de reporte',   config.title],
      ['Fecha generación',  ahora.toLocaleString('es-MX')],
      ['Total de registros', data.length],
      ...(fecha_inicio ? [['Desde', fecha_inicio]]         : []),
      ...(fecha_fin    ? [['Hasta', fecha_fin]]             : []),
      ...(estado       ? [['Estado', estado]]               : []),
      ...(area_id      ? [['Área ID', area_id]]             : []),
    ];

    metaData.forEach((pair, i) => {
      const row = wsMeta.addRow(pair);
      row.getCell(1).font = { bold: true, color: { argb: 'FF374151' } };
      row.getCell(2).font = { color: { argb: 'FF1E293B' } };
      if (i % 2 === 0) {
        row.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }; });
      }
      row.height = 18;
    });

    /* ── Stream al response ── */
    const filename = `${tipo}-${ahora.toISOString().slice(0, 10)}.xlsx`;
    res.setHeader('Content-Type',        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await wb.xlsx.write(res);
    res.end();

  } catch (error) {
    console.error('Error generando Excel:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Error al generar el Excel' });
    }
  }
};

module.exports = { getPreview, generatePDF, generateExcel };