const pool = require('../config/db');
const { formatearScomp } = require('./equiposM');

const perifericosM = {
  obtenerTodos: async () => {
    const query = `
      SELECT 
        p.id, p.codigo, p.tipo, p.modelo_id, p.estado,
        p.equipo_id, p.area_id,
        mo.nombre AS modelo,
        ma.nombre AS marca,
        a.nombre AS area_nombre
      FROM perifericos p
      LEFT JOIN modelos mo ON p.modelo_id = mo.id
      LEFT JOIN marcas  ma ON mo.marca_id = ma.id
      LEFT JOIN areas   a  ON p.area_id   = a.id
      ORDER BY p.codigo ASC
    `;
    const result = await pool.query(query);
    return result.rows;
  },

  obtenerPorEquipo: async (equipoId) => {
    const scompFormateado = formatearScomp(equipoId);
    const query = `
      SELECT 
        p.*,
        mo.nombre AS modelo,
        ma.nombre AS marca
      FROM perifericos p
      LEFT JOIN modelos mo ON p.modelo_id = mo.id
      LEFT JOIN marcas  ma ON mo.marca_id = ma.id
      WHERE p.equipo_id = $1
      ORDER BY p.tipo ASC
    `;
    const result = await pool.query(query, [scompFormateado]);
    return result.rows;
  },

  crear: async (datos) => {
    const { codigo, tipo, modelo_id, estado, equipo_id, area_id } = datos;
    const equipoIdFinal = equipo_id ? formatearScomp(equipo_id) : null;

    const query = `
      INSERT INTO perifericos (codigo, tipo, modelo_id, estado, equipo_id, area_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const values = [
      codigo.trim(),
      tipo.trim(),
      modelo_id || null,
      estado || 'Activo',
      equipoIdFinal,
      equipoIdFinal ? null : (area_id || null)
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  },

  actualizar: async (id, datos) => {
    const { codigo, tipo, modelo_id, estado, equipo_id, area_id } = datos;
    const equipoIdFinal = equipo_id ? formatearScomp(equipo_id) : null;

    const query = `
      UPDATE perifericos
      SET 
        codigo = $1,
        tipo = $2,
        modelo_id = $3,
        estado = $4,
        equipo_id = $5,
        area_id = $6
      WHERE id = $7
      RETURNING *
    `;
    const values = [
      codigo.trim(),
      tipo.trim(),
      modelo_id || null,
      estado,
      equipoIdFinal,
      equipoIdFinal ? null : (area_id || null),
      id
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  },

  eliminar: async (id) => {
    const query = 'DELETE FROM perifericos WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  },

  // ── Incidencias de Periféricos ── (sin cambios, no dependen de marca/modelo)
  registrarIncidencia: async (datos) => {
    const { periferico_id, tipo, descripcion, usuario_id, acciones, estado } = datos;
    const query = `
      INSERT INTO incidencias_perifericos (
        periferico_id, tipo, descripcion, usuario_id, acciones, estado
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const values = [
      periferico_id,
      tipo || null,
      descripcion,
      usuario_id || null,
      acciones || null,
      estado || 'Pendiente'
    ];
    const result = await pool.query(query, values);
    return result.rows[0];
  },

  obtenerIncidenciasPorPeriferico: async (perifericoId) => {
    const query = `
      SELECT ip.*, u.nombre AS usuario_nombre, u.apellido_paterno AS usuario_apellido
      FROM incidencias_perifericos ip
      LEFT JOIN usuarios u ON ip.usuario_id = u.numero_control
      WHERE ip.periferico_id = $1
      ORDER BY ip.fecha_ingreso DESC
    `;
    const result = await pool.query(query, [perifericoId]);
    return result.rows;
  }
};

module.exports = perifericosM;