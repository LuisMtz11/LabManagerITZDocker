const ActividadM = require('../models/actividadM');

const obtenerActividadGlobal = async (req, res) => {
  try {
    const actividades = await ActividadM.obtenerBitacoraGlobal();
    res.json(actividades);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener la bitácora global' });
  }
};

module.exports = { obtenerActividadGlobal };