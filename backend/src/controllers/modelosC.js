const modelosM = require('../models/modelosM');

const obtenerModelos = async (req, res) => {
  try {
    const modelos = await modelosM.obtenerTodos();
    res.json(modelos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los modelos' });
  }
};

const obtenerModelosPorMarca = async (req, res) => {
  try {
    const { marca_id } = req.params;
    const modelos = await modelosM.obtenerPorMarca(marca_id);
    res.json(modelos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los modelos de la marca' });
  }
};

const crearModelo = async (req, res) => {
  try {
    const { nombre, marca_id } = req.body;
    if (!nombre || !marca_id) {
      return res.status(400).json({ error: 'Nombre y marca_id son requeridos' });
    }
    const nuevoModelo = await modelosM.crear(nombre, marca_id);
    res.status(201).json(nuevoModelo);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ese modelo ya está registrado para la marca seleccionada.' });
    }
    res.status(500).json({ error: 'Error al crear el modelo' });
  }
};

const actualizarModelo = async (req, res) => {
  try {
    const { nombre, marca_id } = req.body;
    if (!nombre || !marca_id) {
      return res.status(400).json({ error: 'Nombre y marca_id son requeridos' });
    }
    const modeloActualizado = await modelosM.actualizar(req.params.id, nombre, marca_id);
    if (!modeloActualizado) {
      return res.status(404).json({ error: 'Modelo no encontrado' });
    }
    res.json(modeloActualizado);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ese modelo ya existe para la marca indicada.' });
    }
    res.status(500).json({ error: 'Error al actualizar el modelo' });
  }
};

const eliminarModelo = async (req, res) => {
  try {
    if (req.user && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'Acceso denegado. Solo administradores pueden eliminar modelos.' });
    }
    const modeloEliminado = await modelosM.eliminar(req.params.id);
    if (!modeloEliminado) {
      return res.status(404).json({ error: 'Modelo no encontrado' });
    }
    res.json({ message: 'Modelo eliminado correctamente', modelo: modeloEliminado });
  } catch (error) {
    console.error(error);
    if (error.code === '23503') {
      return res.status(400).json({ error: 'No se puede eliminar el modelo porque está asignado a uno o más equipos.' });
    }
    res.status(500).json({ error: 'Error al eliminar el modelo' });
  }
};

module.exports = {
  obtenerModelos,
  obtenerModelosPorMarca,
  crearModelo,
  actualizarModelo,
  eliminarModelo
};