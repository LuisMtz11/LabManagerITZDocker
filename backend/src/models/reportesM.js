const pool = require('../config/db');
 
// Nota: las llaves de cada reporte son los nombres de columna ("SCOMP", "Estado"…).
// Reports.jsx, el PDF, el Excel y la impresión las usan tal cual como encabezados.
 
const ReportesM = {
 
  /* ── INVENTARIO ── */
  getInventario: async ({ estado, area_id } = {}) => {
    let query = `
      SELECT
        e.id_scomp        AS "SCOMP",
        e.no_inventario   AS "No. Inventario",
        e.no_serie        AS "No. Serie",
        e.no_sep          AS "No. SEP",
        ma.nombre         AS "Marca",
        mo.nombre         AS "Modelo",
        e.estado          AS "Estado",
        a_p.nombre        AS "Área",
        -- Dónde está ahora: un área del laboratorio o, si salió, su ubicación externa (Edificio-Salón)
        COALESCE(a_u.nombre, e.ubicacion_externa) AS "Ubicación actual",
        TO_CHAR(tr.fecha_retorno_programada, 'DD/MM/YYYY') AS "Retorno programado",
        (SELECT string_agg(p.tipo || ' ' || p.codigo, ', ' ORDER BY p.tipo)
           FROM perifericos p
           WHERE p.equipo_id = e.id_scomp)                 AS "Periféricos",
        (SELECT mt.tipo || ' (' || mt.estado || ')'
           FROM mantenimiento mt
           WHERE mt.equipo_id = e.id_scomp AND mt.estado IN ('Pendiente', 'En proceso')
           LIMIT 1)                                        AS "Mantenimiento abierto",
        (SELECT TO_CHAR(MAX(mt.fecha_ingreso), 'DD/MM/YYYY')
           FROM mantenimiento mt
           WHERE mt.equipo_id = e.id_scomp)                AS "Último mantenimiento",
        TO_CHAR(e.fecha_registro, 'DD/MM/YYYY')            AS "Registro"
      FROM equipos e
      INNER JOIN modelos mo ON e.modelo_id = mo.id
      INNER JOIN marcas  ma ON mo.marca_id = ma.id
      LEFT JOIN areas a_p ON e.area_id = a_p.id
      LEFT JOIN areas a_u ON e.ubi_id  = a_u.id
      LEFT JOIN LATERAL (
        SELECT mv.fecha_retorno_programada
        FROM movimientos mv
        WHERE mv.equipo_id = e.id_scomp AND mv.devuelto = FALSE
        ORDER BY mv.fecha DESC
        LIMIT 1
      ) tr ON TRUE
    `;
    const values = [];
    const conds  = [];
    let i = 1;
 
    if (estado)  { conds.push(`e.estado  = $${i++}`); values.push(estado);  }
    if (area_id) { conds.push(`e.area_id = $${i++}`); values.push(area_id); }
    if (conds.length) query += ' WHERE ' + conds.join(' AND ');
    query += ' ORDER BY e.id_scomp';
 
    const result = await pool.query(query, values);
    return result.rows;
  },
 
  /* ── MOVIMIENTOS ── */
  getMovimientos: async ({ fecha_inicio, fecha_fin } = {}) => {
    let query = `
      SELECT
        TO_CHAR(m.fecha, 'DD/MM/YYYY HH24:MI') AS "Fecha",
        e.id_scomp    AS "SCOMP",
        ma.nombre     AS "Marca",
        mo.nombre     AS "Modelo",
        -- Origen y destino: área del laboratorio o ubicación externa (Edificio-Salón)
        COALESCE(ao.nombre, m.origen_externo) AS "Origen",
        COALESCE(ad.nombre, m.destino_edificio || COALESCE('-' || m.destino_salon, '')) AS "Destino",
        ev.nombre_evento AS "Evento",
        m.solicitante    AS "Solicitante",
        m.motivo         AS "Motivo",
        TO_CHAR(m.fecha_retorno_programada, 'DD/MM/YYYY') AS "Retorno programado",
        CASE
          WHEN m.devuelto THEN 'Devuelto'
          WHEN m.fecha_retorno_programada IS NOT NULL
               AND m.fecha_retorno_programada < CURRENT_DATE THEN 'Vencido'
          ELSE 'Pendiente'
        END AS "Estado",
        TO_CHAR(m.fecha_retorno_real, 'DD/MM/YYYY HH24:MI') AS "Devuelto el",
        u.nombre || ' ' || u.apellido_paterno AS "Responsable"
      FROM movimientos m
      LEFT JOIN equipos  e  ON m.equipo_id      = e.id_scomp
      LEFT JOIN modelos  mo ON e.modelo_id      = mo.id
      LEFT JOIN marcas   ma ON mo.marca_id      = ma.id
      LEFT JOIN areas    ao ON m.origen_id      = ao.id
      LEFT JOIN areas    ad ON m.destino_id     = ad.id
      LEFT JOIN usuarios u  ON m.responsable_id = u.numero_control
      LEFT JOIN solicitudes_eventos ev ON m.evento_id = ev.id
    `;
    const values = [];
    const conds  = [];
    let i = 1;
 
    if (fecha_inicio) { conds.push(`m.fecha >= $${i++}`); values.push(fecha_inicio); }
    if (fecha_fin)    { conds.push(`m.fecha <= $${i++}`); values.push(fecha_fin + ' 23:59:59'); }
    if (conds.length) query += ' WHERE ' + conds.join(' AND ');
    query += ' ORDER BY m.fecha DESC';
 
    const result = await pool.query(query, values);
    return result.rows;
  },
 
  /* ── MANTENIMIENTO ── */
  getMantenimiento: async ({ fecha_inicio, fecha_fin, estado } = {}) => {
    let query = `
      SELECT
        TO_CHAR(mt.fecha_ingreso, 'DD/MM/YYYY') AS "Ingreso",
        e.id_scomp      AS "SCOMP",
        ma.nombre       AS "Marca",
        mo.nombre       AS "Modelo",
        COALESCE(a_u.nombre, e.ubicacion_externa) AS "Ubicación",
        mt.tipo         AS "Tipo",
        mt.descripcion  AS "Problema",
        mt.acciones     AS "A realizar",
        mt.estado       AS "Estado",
        TO_CHAR(mt.fecha_salida, 'DD/MM/YYYY') AS "Salida",
        -- Duración: hasta la salida si ya cerró; hasta hoy si sigue abierto
        GREATEST(0, COALESCE(mt.fecha_salida, NOW())::date - mt.fecha_ingreso::date) AS "Días",
        (SELECT s.nota
           FROM mantenimiento_seguimiento s
           WHERE s.mantenimiento_id = mt.id
             AND s.nota IS NOT NULL
             AND s.estado_anterior IS NOT NULL
           ORDER BY s.fecha DESC, s.id DESC
           LIMIT 1)     AS "Último seguimiento",
        u.nombre || ' ' || u.apellido_paterno AS "Técnico"
      FROM mantenimiento mt
      LEFT JOIN equipos  e   ON mt.equipo_id  = e.id_scomp
      LEFT JOIN modelos  mo  ON e.modelo_id   = mo.id
      LEFT JOIN marcas   ma  ON mo.marca_id   = ma.id
      LEFT JOIN areas    a_u ON e.ubi_id      = a_u.id
      LEFT JOIN usuarios u   ON mt.usuario_id = u.numero_control
    `;
    const values = [];
    const conds  = [];
    let i = 1;
 
    if (fecha_inicio) { conds.push(`mt.fecha_ingreso >= $${i++}`); values.push(fecha_inicio); }
    if (fecha_fin)    { conds.push(`mt.fecha_ingreso <= $${i++}`); values.push(fecha_fin + ' 23:59:59'); }
    if (estado)       { conds.push(`mt.estado = $${i++}`);          values.push(estado); }
    if (conds.length) query += ' WHERE ' + conds.join(' AND ');
    query += ' ORDER BY mt.fecha_ingreso DESC';
 
    const result = await pool.query(query, values);
    return result.rows;
  },
 
};
 
module.exports = ReportesM;
 