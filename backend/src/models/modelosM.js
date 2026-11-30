const pool = require('../config/db');

const modelosM = {
  // Obtener todos los modelos incluyendo el nombre de su marca
  obtenerTodos: async () => {
    const query = `
      SELECT m.id, m.nombre, m.marca_id, ma.nombre AS marca_nombre
      FROM modelos m
      INNER JOIN marcas ma ON m.marca_id = ma.id
      ORDER BY ma.nombre ASC, m.nombre ASC
    `;
    const result = await pool.query(query);
    return result.rows;
  },

  // Obtener modelos filtrados por marca_id (esencial para el selector en cascada)
  obtenerPorMarca: async (marcaId) => {
    const query = `
      SELECT id, nombre, marca_id 
      FROM modelos 
      WHERE marca_id = $1 
      ORDER BY nombre ASC
    `;
    const result = await pool.query(query, [marcaId]);
    return result.rows;
  },

  // Obtener modelo por ID
  obtenerPorId: async (id) => {
    const query = `
      SELECT m.id, m.nombre, m.marca_id, ma.nombre AS marca_nombre
      FROM modelos m
      INNER JOIN marcas ma ON m.marca_id = ma.id
      WHERE m.id = $1
    `;
    const result = await pool.query(query, [id]);
    return result.rows[0];
  },

  // Crear modelo vinculado a marca
  crear: async (nombre, marcaId) => {
    const query = `
      INSERT INTO modelos (nombre, marca_id) 
      VALUES ($1, $2) 
      RETURNING *
    `;
    const result = await pool.query(query, [nombre.trim().toUpperCase(), marcaId]);
    return result.rows[0];
  },

  // Actualizar modelo
  actualizar: async (id, nombre, marcaId) => {
    const query = `
      UPDATE modelos 
      SET nombre = $1, marca_id = $2 
      WHERE id = $3 
      RETURNING *
    `;
    const result = await pool.query(query, [nombre.trim().toUpperCase(), marcaId, id]);
    return result.rows[0];
  },

  // Eliminar modelo
  eliminar: async (id) => {
    const query = 'DELETE FROM modelos WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }
};

module.exports = modelosM;