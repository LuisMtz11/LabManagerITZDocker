const marcasM = require('../models/marcasM');

const obtenerMarcas = async (req, res) => {
  try {
    const marcas = await marcasM.obtenerTodas();
    res.json(marcas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener las marcas' });
  }
};

const obtenerMarcaPorId = async (req, res) => {
  try {
    const marca = await marcasM.obtenerPorId(req.params.id);
    if (!marca) {
      return res.status(404).json({ error: 'Marca no encontrada' });
    }
    res.json(marca);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener la marca' });
  }
};

const crearMarca = async (req, res) => {
  try {
    const { nombre } = req.body;
    if (!nombre) {
      return res.status(400).json({ error: 'El nombre de la marca es requerido' });
    }
    const nuevaMarca = await marcasM.crear(nombre);
    res.status(201).json(nuevaMarca);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe una marca con ese nombre.' });
    }
    res.status(500).json({ error: 'Error al crear la marca' });
  }
};

const actualizarMarca = async (req, res) => {
  try {
    const { nombre } = req.body;
    if (!nombre) {
      return res.status(400).json({ error: 'El nombre de la marca es requerido' });
    }
    const marcaActualizada = await marcasM.actualizar(req.params.id, nombre);
    if (!marcaActualizada) {
      return res.status(404).json({ error: 'Marca no encontrada' });
    }
    res.json(marcaActualizada);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe una marca con ese nombre.' });
    }
    res.status(500).json({ error: 'Error al actualizar la marca' });
  }
};

const eliminarMarca = async (req, res) => {
  try {
    if (req.user && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'Acceso denegado. Solo administradores pueden eliminar marcas.' });
    }
    const marcaEliminada = await marcasM.eliminar(req.params.id);
    if (!marcaEliminada) {
      return res.status(404).json({ error: 'Marca no encontrada' });
    }
    res.json({ message: 'Marca eliminada correctamente', marca: marcaEliminada });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar la marca' });
  }
};

module.exports = {
  obtenerMarcas,
  obtenerMarcaPorId,
  crearMarca,
  actualizarMarca,
  eliminarMarca
};