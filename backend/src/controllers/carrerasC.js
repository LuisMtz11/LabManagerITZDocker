const carrerasM = require('../models/carrerasM');

const obtenerCarreras = async (req, res) => {
  try {
    const carreras = await carrerasM.obtenerTodas();
    res.json(carreras);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener carreras' });
  }
};

module.exports = { obtenerCarreras };