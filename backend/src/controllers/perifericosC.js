const XLSX = require('xlsx');
const perifericosM = require('../models/perifericosM');

const COLUMNAS_PLANTILLA = [
  'codigo',
  'tipo',
  'marca',
  'modelo',
  'estado',
  'equipo_id',
  'area',
];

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

const cambiarEstadoPeriferico = async (req, res) => {
  try {
    if (req.user && req.user.rol === 'auxiliar') {
      return res.status(403).json({
        error: 'Acceso denegado. Los auxiliares no pueden cambiar el estado de periféricos.',
      });
    }

    const { estado } = req.body;
    if (!estado || !perifericosM.ESTADOS_PERIFERICO.includes(estado)) {
      return res.status(400).json({
        error: `Estado inválido. Valores permitidos: ${perifericosM.ESTADOS_PERIFERICO.join(', ')}.`,
      });
    }

    const actualizado = await perifericosM.cambiarEstado(req.params.id, estado);
    if (!actualizado) {
      return res.status(404).json({ error: 'Periférico no encontrado' });
    }
    res.json(actualizado);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al cambiar el estado del periférico' });
  }
};

// ── Incidencias ──
const registrarIncidencia = async (req, res) => {
  try {
    const estadoIncidencia = req.body?.estado || 'Pendiente';
    if (!perifericosM.ESTADOS_INCIDENCIA.includes(estadoIncidencia)) {
      return res.status(400).json({
        error: `Estado de incidencia inválido. Valores permitidos: ${perifericosM.ESTADOS_INCIDENCIA.join(', ')}.`,
      });
    }
    if (!req.body?.periferico_id || !req.body?.descripcion) {
      return res.status(400).json({ error: 'periferico_id y descripcion son obligatorios.' });
    }

    const datos = { ...req.body, estado: estadoIncidencia, usuario_id: req.user ? req.user.numero_control : null };
    const incidencia = await perifericosM.registrarIncidencia(datos);
    res.status(201).json(incidencia);
  } catch (error) {
    console.error(error);
    if (error.code === '23503') {
      return res.status(404).json({ error: 'El periférico especificado no existe.' });
    }
    res.status(500).json({ error: 'Error al registrar la incidencia del periférico' });
  }
};

const actualizarIncidencia = async (req, res) => {
  try {
    if (req.user && req.user.rol === 'auxiliar') {
      return res.status(403).json({
        error: 'Acceso denegado. Los auxiliares no pueden actualizar incidencias.',
      });
    }

    const { estado, acciones } = req.body;
    if (estado !== undefined && !perifericosM.ESTADOS_INCIDENCIA.includes(estado)) {
      return res.status(400).json({
        error: `Estado de incidencia inválido. Valores permitidos: ${perifericosM.ESTADOS_INCIDENCIA.join(', ')}.`,
      });
    }

    const actualizada = await perifericosM.actualizarIncidencia(req.params.id, { estado, acciones });
    if (!actualizada) {
      return res.status(404).json({ error: 'Incidencia no encontrada' });
    }
    res.json(actualizada);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar la incidencia del periférico' });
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

const descargarPlantilla = async (req, res) => {
  try {
    const filaEjemplo = {
      codigo: 'MON-0001',
      tipo: 'Monitor',
      marca: 'Dell',
      modelo: 'P2422H',
      estado: 'Activo',
      equipo_id: 'SCOMP-0001',
      area: 'Laboratorio 1',
    };

    const ws = XLSX.utils.json_to_sheet([filaEjemplo], { header: COLUMNAS_PLANTILLA });
    ws['!cols'] = [
      { wch: 16 },
      { wch: 14 },
      { wch: 16 },
      { wch: 20 },
      { wch: 16 },
      { wch: 15 },
      { wch: 22 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Perifericos');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="plantilla_perifericos.xlsx"');
    res.send(buffer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al generar la plantilla Excel de periféricos' });
  }
};

const importarPerifericos = async (req, res) => {
  try {
    if (req.user && req.user.rol === 'auxiliar') {
      return res.status(403).json({
        error: 'Acceso denegado. Los auxiliares no pueden importar periféricos.',
      });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        error: 'Debes seleccionar un archivo Excel (.xlsx o .xls).',
      });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return res.status(400).json({ error: 'El archivo Excel no contiene hojas.' });
    }

    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const matriz = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: '', raw: false });

    if (!matriz || matriz.length === 0) {
      return res.status(400).json({ error: 'El archivo Excel está vacío.' });
    }

    const encabezados = matriz[0].map((col) => String(col ?? '').trim().toLowerCase());
    const indiceColumna = new Map();
    encabezados.forEach((nombre, idx) => {
      if (nombre && !indiceColumna.has(nombre)) {
        indiceColumna.set(nombre, idx);
      }
    });

    const faltantes = ['codigo', 'tipo'].filter((col) => !indiceColumna.has(col));
    if (faltantes.length > 0) {
      return res.status(400).json({
        error: `El archivo no contiene las columnas obligatorias: ${faltantes.join(', ')}.`,
      });
    }

    const leerCelda = (filaArr, columna) => {
      const idx = indiceColumna.get(columna);
      return idx !== undefined ? filaArr[idx] : '';
    };

    const filas = [];
    for (let i = 1; i < matriz.length; i += 1) {
      const filaArr = matriz[i] || [];
      const tieneDatos = COLUMNAS_PLANTILLA.some((col) => {
        const val = leerCelda(filaArr, col);
        return String(val ?? '').trim() !== '';
      });
      if (!tieneDatos) continue;

      filas.push({
        fila: i + 1,
        codigo: leerCelda(filaArr, 'codigo'),
        tipo: leerCelda(filaArr, 'tipo'),
        marca: leerCelda(filaArr, 'marca'),
        modelo: leerCelda(filaArr, 'modelo'),
        estado: leerCelda(filaArr, 'estado'),
        equipo_id: leerCelda(filaArr, 'equipo_id'),
        area: leerCelda(filaArr, 'area'),
      });
    }

    if (filas.length === 0) {
      return res.status(400).json({
        error: 'El archivo Excel no contiene registros para importar.',
      });
    }

    const reporte = await perifericosM.importarMasivo(filas);
    res.json(reporte);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al importar los periféricos desde Excel' });
  }
};

module.exports = {
  obtenerPerifericos,
  crearPeriferico,
  actualizarPeriferico,
  eliminarPeriferico,
  cambiarEstadoPeriferico,
  registrarIncidencia,
  actualizarIncidencia,
  obtenerIncidencias,
  descargarPlantilla,
  importarPerifericos,
};