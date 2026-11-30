const pool = require('../config/db');

const DashboardM = {
  obtenerStats: async () => {
    const [statsResult, movimientosResult, areasResult] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int                                            AS total,
          COUNT(*) FILTER (WHERE estado = 'Activo')::int          AS activos,
          COUNT(*) FILTER (WHERE estado = 'En mantenimiento')::int AS en_mantenimiento,
          COUNT(*) FILTER (WHERE estado = 'Inactivo')::int        AS inactivos,
          COUNT(*) FILTER (WHERE estado = 'Baja')::int            AS dados_de_baja,
          COUNT(*) FILTER (WHERE estado = 'Extraviado')::int      AS extraviados,
          COUNT(*) FILTER (WHERE estado = 'En Evento')::int       AS en_evento,
          (SELECT COUNT(*)::int FROM movimientos)                  AS total_movimientos
        FROM equipos
      `),
      pool.query(`
        SELECT
          m.id, m.fecha, m.motivo,
          e.id_scomp, ma.nombre AS marca, mo.nombre AS modelo,
          COALESCE(a_origen.nombre, m.origen_externo) AS origen,
          COALESCE(a_destino.nombre, m.destino_edificio || COALESCE('-' || m.destino_salon, '')) AS destino,u.nombre || ' ' || u.apellido_paterno AS responsable
          FROM movimientos m
          LEFT JOIN equipos  e          ON m.equipo_id      = e.id_scomp
          LEFT JOIN modelos  mo         ON e.modelo_id      = mo.id
          LEFT JOIN marcas   ma         ON mo.marca_id      = ma.id
          LEFT JOIN areas    a_origen   ON m.origen_id      = a_origen.id
          LEFT JOIN areas    a_destino  ON m.destino_id     = a_destino.id
          LEFT JOIN usuarios u          ON m.responsable_id = u.numero_control
          ORDER BY m.fecha DESC
          LIMIT 5
      `),
      pool.query(`
        SELECT
          a.id, a.nombre,
          COUNT(e.id_scomp)::int AS total_equipos,
          COUNT(e.id_scomp) FILTER (WHERE e.estado = 'Activo')::int AS activos,
          COUNT(e.id_scomp) FILTER (WHERE e.estado = 'En mantenimiento')::int AS en_mantenimiento
        FROM areas a
        JOIN equipos e ON e.ubi_id = a.id
        GROUP BY a.id, a.nombre
        ORDER BY total_equipos DESC
        LIMIT 6
      `).catch(() => ({ rows: [] })),
    ]);

    return {
      stats:                statsResult.rows[0],
      movimientos_recientes: movimientosResult.rows,
      equipos_por_area:     areasResult.rows || [],
    };
  },
};

module.exports = DashboardM;