const DashboardM = require('../models/dashboardM');

const obtenerDashboard = async (req, res) => {
  try {
    const data = await DashboardM.obtenerStats();
    res.json(data);
  } catch (error) {
    console.error('Error al obtener dashboard:', error);
    res.status(500).json({ error: 'Error al obtener los datos del dashboard' });
  }
};

module.exports = { obtenerDashboard };
