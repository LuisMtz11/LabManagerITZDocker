const perifericosM = require('../models/perifericosM');

const obtenerPerifericos = async (req, res) => {
  try {
    const { equipo_id } = req.query;
    if (equipo_id) {
      const lista = await perifericosM.obtenerPorEquipo(equipo_id);
      return res.json(lista);
    }
    const perifericos = await perifericosM.obtenerTodos();
    res.json(perifericos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener periféricos' });
  }
};

const crearPeriferico = async (req, res) => {
  try {
    const nuevo = await perifericosM.crear(req.body);
    res.status(201).json(nuevo);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      if (error.constraint === 'idx_equipo_tipo_periferico') {
        return res.status(400).json({ error: 'Este equipo ya tiene asignado un periférico del mismo tipo (solo se permite máximo uno por tipo).' });
      }
      return res.status(400).json({ error: 'El código del periférico ya existe en el sistema.' });
    }
    res.status(500).json({ error: 'Error al registrar el periférico' });
  }
};

const actualizarPeriferico = async (req, res) => {
  try {
    const actualizado = await perifericosM.actualizar(req.params.id, req.body);
    if (!actualizado) {
      return res.status(404).json({ error: 'Periférico no encontrado' });
    }
    res.json(actualizado);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      if (error.constraint === 'idx_equipo_tipo_periferico') {
        return res.status(400).json({ error: 'El equipo destino ya cuenta con un periférico de este tipo.' });
      }
      return res.status(400).json({ error: 'El código ingresado ya está en uso.' });
    }
    res.status(500).json({ error: 'Error al actualizar el periférico' });
  }
};

const eliminarPeriferico = async (req, res) => {
  try {
    if (req.user && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'Acceso denegado. Solo administradores pueden eliminar periféricos.' });
    }
    const eliminado = await perifericosM.eliminar(req.params.id);
    if (!eliminado) {
      return res.status(404).json({ error: 'Periférico no encontrado' });
    }
    res.json({ message: 'Periférico eliminado correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el periférico' });
  }
};

// ── Incidencias ──
const registrarIncidencia = async (req, res) => {
  try {
    const datos = { ...req.body, usuario_id: req.user ? req.user.numero_control : null };
    const incidencia = await perifericosM.registrarIncidencia(datos);
    res.status(201).json(incidencia);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar la incidencia del periférico' });
  }
};

const obtenerIncidencias = async (req, res) => {
  try {
    const { periferico_id } = req.params;
    const historial = await perifericosM.obtenerIncidenciasPorPeriferico(periferico_id);
    res.json(historial);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el historial de incidencias' });
  }
};

module.exports = {
  obtenerPerifericos,
  crearPeriferico,
  actualizarPeriferico,
  eliminarPeriferico,
  registrarIncidencia,
  obtenerIncidencias
};