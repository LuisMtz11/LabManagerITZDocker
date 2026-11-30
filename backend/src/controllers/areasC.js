const pool = require('../config/db'); 
const obtenerAreas = async (req, res) => {
  try {
    const result = await pool.query('SELECT id, nombre FROM areas ORDER BY nombre');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener áreas:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

module.exports = { obtenerAreas };