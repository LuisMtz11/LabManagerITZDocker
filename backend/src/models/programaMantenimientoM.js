const pool = require('../config/db');

const ProgramaMantenimientoM = {
  obtenerTodos: async (filtros = {}) => {
    let query = `
      SELECT pm.*, a.nombre AS area_nombre, u.nombre || ' ' || u.apellido_paterno AS creado_por_nombre
      FROM programa_mantenimiento pm
      LEFT JOIN areas a ON pm.area_id = a.id
      LEFT JOIN usuarios u ON pm.creado_por = u.numero_control
    `;
    const values = [];
    const condiciones = [];
    let contador = 1;

    const columnasValidas = ['area_id', 'estado', 'anio', 'semestre', 'tipo'];
    for (const [key, value] of Object.entries(filtros)) {
      if (columnasValidas.includes(key) && value !== undefined && value !== '') {
        condiciones.push(`pm.${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }

    if (condiciones.length > 0) {
      query += ' WHERE ' + condiciones.join(' AND ');
    }

    query += ' ORDER BY pm.fecha_inicio ASC';
    const result = await pool.query(query, values);
    return result.rows;
  },

  obtenerPorId: async (id) => {
    const result = await pool.query(`
      SELECT pm.*, a.nombre AS area_nombre, u.nombre || ' ' || u.apellido_paterno AS creado_por_nombre
      FROM programa_mantenimiento pm
      LEFT JOIN areas a ON pm.area_id = a.id
      LEFT JOIN usuarios u ON pm.creado_por = u.numero_control
      WHERE pm.id = $1
    `, [id]);
    return result.rows[0];
  },

  crear: async (programa) => {
    const { servicio, tipo, area_id, semestre, anio, fecha_inicio, fecha_fin, creado_por } = programa;
    const result = await pool.query(
      `INSERT INTO programa_mantenimiento
       (servicio, tipo, area_id, semestre, anio, fecha_inicio, fecha_fin, estado, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pendiente', $8) RETURNING *`,
      [servicio, tipo, area_id, semestre, anio, fecha_inicio, fecha_fin, creado_por]
    );
    return result.rows[0];
  },

  completar: async (id) => {
    const result = await pool.query(
      `UPDATE programa_mantenimiento SET estado = 'Completado' WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  },

  proximosVencer: async (dias = 5) => {
    const result = await pool.query(`
      SELECT pm.*, a.nombre AS area_nombre
      FROM programa_mantenimiento pm
      LEFT JOIN areas a ON pm.area_id = a.id
      WHERE pm.estado = 'Pendiente'
        AND pm.fecha_inicio >= CURRENT_DATE
        AND pm.fecha_inicio <= CURRENT_DATE + ($1 * INTERVAL '1 day')
      ORDER BY pm.fecha_inicio ASC
    `, [dias]);
    return result.rows;
  },
};

module.exports = ProgramaMantenimientoM;