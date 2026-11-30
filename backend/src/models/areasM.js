const pool = require('../config/db');

const AreasM = {
  obtenerTodas: async () => {
    const result = await pool.query('SELECT id, nombre FROM areas ORDER BY nombre');
    return result.rows;
  }
};

module.exports = AreasM;