const pool = require('../config/db');
 
const MantenimientoM = {
  obtenerTodos: async (filtros) => {
    let query = `
      SELECT m.*, e.id_scomp, u.nombre || ' ' || u.apellido_paterno AS registrado_por
      FROM mantenimiento m
      LEFT JOIN equipos e ON m.equipo_id = e.id_scomp
      LEFT JOIN usuarios u ON m.usuario_id = u.numero_control
    `;
    const values = [];
    const condiciones = [];
    let contador = 1;
 
    const columnasValidas = ['equipo_id', 'usuario_id', 'tipo', 'estado'];
 
    for (const [key, value] of Object.entries(filtros)) {
      if (columnasValidas.includes(key) && value !== undefined && value !== '') {
        condiciones.push(`m.${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }
 
    if (condiciones.length > 0) {
      query += ' WHERE ' + condiciones.join(' AND ');
    }
 
    query += ' ORDER BY m.fecha_ingreso DESC';
 
    const result = await pool.query(query, values);
    return result.rows;
  },
 
  obtenerPorId: async (id) => {
    const query = `
      SELECT m.*, e.id_scomp, u.nombre || ' ' || u.apellido_paterno AS registrado_por
      FROM mantenimiento m
      LEFT JOIN equipos e ON m.equipo_id = e.id_scomp
      LEFT JOIN usuarios u ON m.usuario_id = u.numero_control
      WHERE m.id = $1
    `;
    const result = await pool.query(query, [id]);
    return result.rows[0];
  },
 
  // Mantenimiento sin cerrar (Pendiente o En proceso) de un equipo, si existe
  obtenerAbierto: async (equipoId) => {
    const result = await pool.query(
      `SELECT id, tipo, estado
       FROM mantenimiento
       WHERE equipo_id = $1 AND estado IN ('Pendiente', 'En proceso')
       LIMIT 1`,
      [equipoId]
    );
    return result.rows[0];
  },
 
  crear: async (mantenimiento) => {
    const { equipo_id, tipo, descripcion, usuario_id, fecha_ingreso, acciones, estado } = mantenimiento;
 
    const result = await pool.query(
      `INSERT INTO mantenimiento (equipo_id, tipo, descripcion, usuario_id, fecha_ingreso, acciones, estado) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [equipo_id, tipo, descripcion, usuario_id, fecha_ingreso, acciones, estado]
    );
    return result.rows[0];
  },
 
  actualizar: async (id, campos) => {
    const setClause = [];
    const values = [];
    let contador = 1;
 
    const camposProhibidos = ['id', 'equipo_id', 'fecha_ingreso'];
 
    for (const [key, value] of Object.entries(campos)) {
      if (!camposProhibidos.includes(key) && value !== undefined) {
        setClause.push(`${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }
 
    if (setClause.length === 0) return null;
 
    values.push(id);
    const query = `UPDATE mantenimiento SET ${setClause.join(', ')} WHERE id = $${contador} RETURNING *`;
 
    const result = await pool.query(query, values);
    return result.rows[0];
  },
 
  // Seguimiento: una fila por cada alta, cambio de estado o nota de un mantenimiento
  registrarSeguimiento: async ({ mantenimiento_id, estado_anterior, estado_nuevo, nota, usuario_id }) => {
    const result = await pool.query(
      `INSERT INTO mantenimiento_seguimiento
         (mantenimiento_id, estado_anterior, estado_nuevo, nota, usuario_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [mantenimiento_id, estado_anterior, estado_nuevo, nota, usuario_id]
    );
    return result.rows[0];
  },
 
  // Seguimientos de varios mantenimientos a la vez, del más antiguo al más reciente
  obtenerSeguimientos: async (ids) => {
    if (!ids || ids.length === 0) return [];
    const result = await pool.query(
      `SELECT s.*, u.nombre || ' ' || u.apellido_paterno AS usuario_nombre
       FROM mantenimiento_seguimiento s
       LEFT JOIN usuarios u ON s.usuario_id = u.numero_control
       WHERE s.mantenimiento_id = ANY($1::int[])
       ORDER BY s.fecha ASC, s.id ASC`,
      [ids]
    );
    return result.rows;
  },
 
  eliminar: async (id) => {
    const result = await pool.query('DELETE FROM mantenimiento WHERE id = $1 RETURNING *', [id]);
    return result.rows[0];
  }
};
 
module.exports = MantenimientoM;