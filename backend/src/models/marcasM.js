const pool = require('../config/db'); // Ajusta la ruta a tu conexión db si difiere

const marcasM = {
  // Obtener todas las marcas ordenadas
  obtenerTodas: async () => {
    const query = 'SELECT * FROM marcas ORDER BY nombre ASC';
    const result = await pool.query(query);
    return result.rows;
  },

  // Obtener una marca por ID
  obtenerPorId: async (id) => {
    const query = 'SELECT * FROM marcas WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  },

  // Crear nueva marca
  crear: async (nombre) => {
    const query = `
      INSERT INTO marcas (nombre) 
      VALUES ($1) 
      RETURNING *
    `;
    const result = await pool.query(query, [nombre.trim().toUpperCase()]);
    return result.rows[0];
  },

  // Actualizar marca existente
  actualizar: async (id, nombre) => {
    const query = `
      UPDATE marcas 
      SET nombre = $1 
      WHERE id = $2 
      RETURNING *
    `;
    const result = await pool.query(query, [nombre.trim().toUpperCase(), id]);
    return result.rows[0];
  },

  // Eliminar marca (Cascade eliminará sus modelos)
  eliminar: async (id) => {
    const query = 'DELETE FROM marcas WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }
};

module.exports = marcasM;