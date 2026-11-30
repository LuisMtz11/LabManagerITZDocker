const XLSX = require('xlsx');
const EquiposM = require('../models/equiposM');
const pool = require('../config/db');
const ErrorNegocio = require('../middlewares/ErrorNegocios'); // ajusta la ruta según dónde lo guardaste

const COLUMNAS_PLANTILLA = [
  'id_scomp',
  'marca',
  'modelo',
  'no_inventario',
  'no_serie',
  'no_sep',
  'area',
  'estado',
];

const manejarError = (error, res, mensajeGenerico) => {
  console.error(error);

  if (error instanceof ErrorNegocio) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error.code === '23505') {
    return res.status(400).json({ error: 'Uno de los identificadores ya está en uso por otro equipo.' });
  }
  if (error.code === '23514') {
    return res.status(400).json({ error: 'El ID SCOMP no cumple con el formato requerido (SCOMP-XXXX).' });
  }
  if (error.code === '23503') {
    return res.status(400).json({ error: 'No se puede eliminar. El equipo tiene mantenimientos, movimientos o periféricos asociados.' });
  }
  res.status(500).json({ error: mensajeGenerico });
};

const obtenerEquipos = async (req, res) => {
  try {
    const filtros = { ...req.query };
    if (filtros.area) {
      filtros.ubi_id = filtros.area;
      delete filtros.area;
    }
    const equipos = await EquiposM.obtenerTodos(filtros);
    res.json(equipos);
  } catch (error) {
    manejarError(error, res, 'Error al obtener los equipos');
  }
};

const obtenerEquipoPorId = async (req, res) => {
  try {
    const equipo = await EquiposM.obtenerPorId(req.params.id);
    if (!equipo) {
      throw new ErrorNegocio('Equipo no encontrado', 404);
    }
    res.json(equipo);
  } catch (error) {
    manejarError(error, res, 'Error al obtener el equipo');
  }
};

const crearEquipo = async (req, res) => {
  try {
    if (req.user && req.user.rol === 'auxiliar') {
      throw new ErrorNegocio('Acceso denegado. Los auxiliares no pueden registrar equipos.', 403);
    }

    const nuevoEquipo = await EquiposM.crear(req.body);
    res.status(201).json(nuevoEquipo);
  } catch (error) {
    manejarError(error, res, 'Error al registrar el equipo');
  }
};

const actualizarEquipo = async (req, res) => {
  try {
    let camposAActualizar = { ...req.body };

    // Solo admin puede renombrar el ID SCOMP (es la llave primaria)
    if (camposAActualizar.id_scomp !== undefined && (!req.user || req.user.rol !== 'admin')) {
      delete camposAActualizar.id_scomp;
    }

    // ── Verificar actividad abierta del equipo: movimiento pendiente, mantenimiento abierto o evento sin devolver ──
    const necesitaVerificar =
      camposAActualizar.area_id !== undefined ||
      camposAActualizar.ubi_id !== undefined ||
      camposAActualizar.ubicacion_externa !== undefined;

    let motivoBloqueo = null;

    if (necesitaVerificar) {
      const [movResult, mantResult, eventoResult] = await Promise.all([
        pool.query('SELECT id FROM movimientos WHERE equipo_id = $1 AND devuelto = FALSE LIMIT 1', [req.params.id]),
        pool.query(`SELECT id FROM mantenimiento WHERE equipo_id = $1 AND estado IN ('Pendiente', 'En proceso') LIMIT 1`, [req.params.id]),
        pool.query('SELECT evento_id FROM evento_equipos WHERE equipo_id = $1 AND devuelto = FALSE LIMIT 1', [req.params.id]),
      ]);

      if (movResult.rows.length > 0) {
        motivoBloqueo = 'tiene un movimiento pendiente de confirmar devolución';
      } else if (mantResult.rows.length > 0) {
        motivoBloqueo = 'tiene un mantenimiento abierto (Pendiente o En proceso)';
      } else if (eventoResult.rows.length > 0) {
        motivoBloqueo = 'está asignado a un evento sin devolver';
      }
    }

    // Si se intenta tocar la ubicación física directamente, bloquear si hay cualquier actividad abierta
    if ((camposAActualizar.ubi_id !== undefined || camposAActualizar.ubicacion_externa !== undefined) && motivoBloqueo) {
      throw new ErrorNegocio(
        `Este equipo ${motivoBloqueo}. Gestiónalo desde el módulo correspondiente antes de cambiar su ubicación.`
      );
    }

    // Si se intenta reasignar el área de pertenencia, bloquear si hay cualquier actividad abierta
    if (camposAActualizar.area_id !== undefined && motivoBloqueo) {
      throw new ErrorNegocio(
        `Este equipo ${motivoBloqueo}. Gestiónalo desde el módulo correspondiente antes de reasignar su área.`
      );
    }

    // Si se reasigna el área de pertenencia y no hay nada pendiente, sincronizar la ubicación física
    if (camposAActualizar.area_id !== undefined && !motivoBloqueo) {
      camposAActualizar.ubi_id = camposAActualizar.area_id;
    }

    if (req.user && req.user.rol === 'auxiliar') {
      const nuevaUbicacion = camposAActualizar.ubi_id;
      camposAActualizar = {};

      if (nuevaUbicacion !== undefined) {
        camposAActualizar.ubi_id = nuevaUbicacion;
      } else {
        throw new ErrorNegocio('Operación denegada. Los auxiliares solo tienen permiso para modificar la ubicación (ubi_id) del equipo.', 403);
      }
    }

    const equipoActualizado = await EquiposM.actualizar(req.params.id, camposAActualizar);

    if (!equipoActualizado) {
      throw new ErrorNegocio('Equipo no encontrado o sin cambios válidos', 404);
    }

    res.json(equipoActualizado);
  } catch (error) {
    manejarError(error, res, 'Error al actualizar el equipo');
  }
};

const eliminarEquipo = async (req, res) => {
  try {
    if (req.user && req.user.rol !== 'admin') {
      throw new ErrorNegocio('Acceso denegado. Solo los administradores pueden eliminar equipos.', 403);
    }

    const equipoEliminado = await EquiposM.eliminar(req.params.id);
    if (!equipoEliminado) {
      throw new ErrorNegocio('Equipo no encontrado', 404);
    }
    res.json({ message: 'Equipo eliminado correctamente', equipo: equipoEliminado });
  } catch (error) {
    manejarError(error, res, 'Error al eliminar el equipo');
  }
};

const descargarPlantilla = async (req, res) => {
  try {
    const filaEjemplo = {
      id_scomp: 'SCOMP-0001',
      marca: 'HP',
      modelo: 'ProDesk 400 G7',
      no_inventario: 'INV-2024-001',
      no_serie: 'MXL1234567',
      no_sep: 'SEP-0001',
      area: 'Laboratorio 1',
      estado: 'Activo',
    };

    const ws = XLSX.utils.json_to_sheet([filaEjemplo], { header: COLUMNAS_PLANTILLA });
    ws['!cols'] = [
      { wch: 15 },
      { wch: 16 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 15 },
      { wch: 22 },
      { wch: 18 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Equipos');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="plantilla_equipos.xlsx"');
    res.send(buffer);
  } catch (error) {
    manejarError(error, res, 'Error al generar la plantilla Excel');
  }
};

const importarEquipos = async (req, res) => {
  try {
    if (req.user && req.user.rol === 'auxiliar') {
      throw new ErrorNegocio('Acceso denegado. Los auxiliares no pueden importar equipos.', 403);
    }

    if (!req.file || !req.file.buffer) {
      throw new ErrorNegocio('Debes seleccionar un archivo Excel (.xlsx o .xls).', 400);
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new ErrorNegocio('El archivo Excel no contiene hojas.', 400);
    }

    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const matriz = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: '', raw: false });

    if (!matriz || matriz.length === 0) {
      throw new ErrorNegocio('El archivo Excel está vacío.', 400);
    }

    const encabezados = matriz[0].map((col) => String(col ?? '').trim().toLowerCase());
    const indiceColumna = new Map();
    encabezados.forEach((nombre, idx) => {
      if (nombre && !indiceColumna.has(nombre)) {
        indiceColumna.set(nombre, idx);
      }
    });

    const faltantes = ['id_scomp', 'marca', 'modelo'].filter((col) => !indiceColumna.has(col));
    if (faltantes.length > 0) {
      throw new ErrorNegocio(
        `El archivo no contiene las columnas obligatorias: ${faltantes.join(', ')}.`,
        400
      );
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
        id_scomp: leerCelda(filaArr, 'id_scomp'),
        marca: leerCelda(filaArr, 'marca'),
        modelo: leerCelda(filaArr, 'modelo'),
        no_inventario: leerCelda(filaArr, 'no_inventario'),
        no_serie: leerCelda(filaArr, 'no_serie'),
        no_sep: leerCelda(filaArr, 'no_sep'),
        area: leerCelda(filaArr, 'area'),
        estado: leerCelda(filaArr, 'estado'),
      });
    }

    if (filas.length === 0) {
      throw new ErrorNegocio('El archivo Excel no contiene registros para importar.', 400);
    }

    const reporte = await EquiposM.importarMasivo(filas);
    res.json(reporte);
  } catch (error) {
    manejarError(error, res, 'Error al importar los equipos desde Excel');
  }
};

module.exports = {
  obtenerEquipos,
  obtenerEquipoPorId,
  crearEquipo,
  actualizarEquipo,
  eliminarEquipo,
  descargarPlantilla,
  importarEquipos,
};