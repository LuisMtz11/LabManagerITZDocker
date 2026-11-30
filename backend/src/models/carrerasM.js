const pool = require('../config/db');

const CarrerasM = {
  obtenerTodas: async () => {
    const result = await pool.query('SELECT id, nombre, clave FROM carreras ORDER BY nombre ASC');
    return result.rows;
  },
};

module.exports = CarrerasM;