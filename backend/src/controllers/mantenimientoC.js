const MantenimientoM = require('../models/mantenimientoM');
const EquiposM       = require('../models/equiposM');
const pool           = require('../config/db');
 
const ESTADOS_VALIDOS  = ['Pendiente', 'En proceso', 'Resuelto', 'Cancelado', 'Baja'];
const ESTADOS_ABIERTOS = ['Pendiente', 'En proceso'];
const ESTADOS_CIERRE   = ['Resuelto', 'Cancelado', 'Baja'];
 
const fechaISO = (f) => (f ? new Date(f).toISOString().split('T')[0] : null);
 
// Las fechas llegan del formulario como 'YYYY-MM-DD' y se guardan como texto, sin convertirlas a Date.
// Con new Date('2026-10-03') JavaScript toma medianoche UTC; al guardarlo en una columna TIMESTAMP
// (sin zona horaria) queda 2026-10-02 18:00 en México, o sea, un día antes.
const esFechaValida = (f) =>
  typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(new Date(`${f}T00:00:00`).getTime());
 
// GET /mantenimiento/requieren-atencion
const obtenerEquiposRequierenAtencion = async (req, res) => {
  try {
    const areaFiltro = req.query.area_id ? parseInt(req.query.area_id, 10) : null;
 
    let query = `
      SELECT DISTINCT e.id_scomp,
        ma.nombre AS marca,
        mo.nombre AS modelo,
        e.estado, e.ubi_id,
        a.nombre AS area_nombre,
        CASE
          WHEN e.estado = 'En mantenimiento' THEN 'en_mantenimiento'
          ELSE 'correctivo_pendiente'
        END AS motivo
      FROM equipos e
      LEFT JOIN modelos mo ON e.modelo_id = mo.id
      LEFT JOIN marcas  ma ON mo.marca_id = ma.id
      LEFT JOIN areas   a  ON e.ubi_id = a.id
      LEFT JOIN mantenimiento m
        ON m.equipo_id = e.id_scomp AND m.tipo IN ('Correctivo', 'Preventivo', 'Software') AND m.estado = 'Pendiente'
      WHERE (e.estado = 'En mantenimiento' OR m.id IS NOT NULL)
    `;
 
    const values = [];
    if (areaFiltro) {
      query += ' AND e.ubi_id = $1';
      values.push(areaFiltro);
    }
 
    query += ' ORDER BY e.id_scomp ASC';
 
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener equipos que requieren atención:', error);
    res.status(500).json({ error: 'Error al obtener los equipos' });
  }
};
 
// GET /mantenimiento/:equipo_id
const obtenerMantenimientosPorEquipo = async (req, res) => {
  try {
    const equipoId = req.params.equipo_id;
    if (!equipoId) {
      return res.status(400).json({ error: 'Debe especificar el equipo' });
    }
 
    const registros = await MantenimientoM.obtenerTodos({ equipo_id: equipoId });
 
    // Seguimiento de todos los registros en una sola consulta, agrupado por mantenimiento
    const seguimientos = await MantenimientoM.obtenerSeguimientos(registros.map(r => r.id));
    const seguimientoPorRegistro = {};
    for (const s of seguimientos) {
      if (!seguimientoPorRegistro[s.mantenimiento_id]) seguimientoPorRegistro[s.mantenimiento_id] = [];
      seguimientoPorRegistro[s.mantenimiento_id].push(s);
    }
 
    const historial = registros.map(reg => ({
      id:           reg.id,
      fecha:        fechaISO(reg.fecha_ingreso),
      fecha_salida: fechaISO(reg.fecha_salida),
      tipo:         reg.tipo,
      problema:     reg.descripcion,
      acciones:     reg.acciones,
      responsable:  reg.registrado_por || 'No especificado',
      estado:       reg.estado || 'Pendiente',
      usuario_id:   reg.usuario_id,
      seguimiento:  seguimientoPorRegistro[reg.id] || [],
    }));
 
    res.json(historial);
  } catch (error) {
    console.error('Error al obtener mantenimientos:', error);
    res.status(500).json({ error: 'Error al obtener el historial de mantenimientos' });
  }
};
 
// POST /mantenimiento
const crearMantenimiento = async (req, res) => {
  try {
    if (req.user.rol !== 'admin' && req.user.rol !== 'servicio') {
      return res.status(403).json({
        error: 'Acceso denegado. Solo administradores o personal de servicio pueden registrar mantenimientos.',
      });
    }
 
    const { equipo_id, fecha, tipo, problema, acciones } = req.body;
 
    if (!equipo_id || !fecha || !tipo) {
      return res.status(400).json({ error: 'Los campos equipo_id, fecha y tipo son obligatorios' });
    }
 
    if (!esFechaValida(fecha)) {
      return res.status(400).json({ error: 'Formato de fecha inválido' });
    }
 
    // El equipo debe existir, estar Activo y sin movimientos o eventos activos
    const eq = await pool.query('SELECT estado FROM equipos WHERE id_scomp = $1', [equipo_id]);
    if (eq.rows.length === 0) {
      return res.status(404).json({ error: 'El equipo especificado no existe' });
    }
    if (eq.rows[0].estado !== 'Activo') {
      return res.status(409).json({
        error: `El equipo se encuentra en estado "${eq.rows[0].estado}". Solo se puede registrar mantenimiento a equipos con estado "Activo".`,
      });
    }

    const [movActivo, eventoActivo] = await Promise.all([
      pool.query('SELECT id FROM movimientos WHERE equipo_id = $1 AND devuelto = FALSE LIMIT 1', [equipo_id]),
      pool.query('SELECT evento_id FROM evento_equipos WHERE equipo_id = $1 AND devuelto = FALSE LIMIT 1', [equipo_id]),
    ]);
    if (movActivo.rows.length > 0) {
      return res.status(409).json({
        error: 'El equipo tiene un movimiento activo sin confirmar devolución. Confirma su retorno antes de registrarlo en mantenimiento.',
      });
    }
    if (eventoActivo.rows.length > 0) {
      return res.status(409).json({
        error: 'El equipo está asignado a un evento activo sin devolver. Regístralo como devuelto antes de enviarlo a mantenimiento.',
      });
    }
 
    // Solo puede haber un mantenimiento abierto por equipo
    const abierto = await MantenimientoM.obtenerAbierto(equipo_id);
    if (abierto) {
      return res.status(409).json({
        error: `Este equipo ya tiene un mantenimiento ${abierto.tipo.toLowerCase()} en estado "${abierto.estado}". Ciérralo antes de registrar uno nuevo.`,
      });
    }
 
    // Todo mantenimiento nuevo inicia como Pendiente
    const nuevoRegistro = await MantenimientoM.crear({
      equipo_id,
      tipo,
      descripcion:   problema,
      acciones,
      fecha_ingreso: fecha, // texto 'YYYY-MM-DD', sin pasar por Date
      usuario_id:    req.user.numero_control,
      estado:        'Pendiente',
    });
 
    // Primera entrada del seguimiento
    await MantenimientoM.registrarSeguimiento({
      mantenimiento_id: nuevoRegistro.id,
      estado_anterior:  null,
      estado_nuevo:     'Pendiente',
      nota:             'Mantenimiento registrado',
      usuario_id:       req.user.numero_control,
    });
 
    // Cualquier tipo de mantenimiento manda el equipo a "En mantenimiento"
    if (['Correctivo', 'Preventivo', 'Software'].includes(tipo)) {
      await EquiposM.actualizar(equipo_id, { estado: 'En mantenimiento' });
    }
 
    res.status(201).json({
      id:          nuevoRegistro.id,
      fecha:       fechaISO(nuevoRegistro.fecha_ingreso),
      tipo:        nuevoRegistro.tipo,
      problema:    nuevoRegistro.descripcion,
      acciones:    nuevoRegistro.acciones,
      responsable: `${req.user.nombre} ${req.user.apellido_paterno}`,
      estado:      nuevoRegistro.estado,
    });
  } catch (error) {
    console.error('Error al crear mantenimiento:', error);
    if (error.code === '23503') {
      return res.status(404).json({ error: 'El equipo especificado no existe' });
    }
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Este equipo ya tiene un mantenimiento abierto' });
    }
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Estado o tipo de mantenimiento inválido' });
    }
    res.status(500).json({ error: 'Error al registrar el mantenimiento' });
  }
};
 
// PATCH /mantenimiento/:id
const actualizarMantenimiento = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });
 
    const registroActual = await MantenimientoM.obtenerPorId(id);
    if (!registroActual) return res.status(404).json({ error: 'Registro no encontrado' });
 
    // Admin puede actualizar cualquiera; servicio solo los suyos
    if (req.user.rol !== 'admin' && registroActual.usuario_id !== req.user.numero_control) {
      return res.status(403).json({ error: 'Solo puedes actualizar tus propios registros de mantenimiento' });
    }
 
    // Un mantenimiento cerrado ya no se modifica
    if (!ESTADOS_ABIERTOS.includes(registroActual.estado)) {
      return res.status(409).json({ error: 'Este mantenimiento ya está cerrado y no se puede modificar' });
    }
 
    const { estado, nota, fecha_salida } = req.body;
    const notaLimpia = typeof nota === 'string' ? nota.trim() : '';
 
    if (estado !== undefined && !ESTADOS_VALIDOS.includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }
    if (registroActual.estado === 'En proceso' && estado === 'Pendiente') {
      return res.status(400).json({ error: 'Un mantenimiento en proceso no puede regresar a pendiente' });
    }
 
    // Si no se manda estado, se conserva el actual (solo se agrega una nota)
    const estadoNuevo = estado ?? registroActual.estado;
 
    if (estadoNuevo === 'Resuelto' && !notaLimpia) {
      return res.status(400).json({ error: 'Describe las acciones realizadas para resolver el mantenimiento' });
    }
    if (estadoNuevo === registroActual.estado && !notaLimpia) {
      return res.status(400).json({ error: 'No hay cambios que guardar' });
    }
 
    // Resuelto, Cancelado y Baja cierran el mantenimiento
    const cierra = ESTADOS_CIERRE.includes(estadoNuevo);
 
    // Las acciones a realizar (texto original) no se sobrescriben; lo nuevo va al seguimiento
    const camposAActualizar = {};
    if (estadoNuevo !== registroActual.estado) camposAActualizar.estado = estadoNuevo;
    if (cierra) {
      if (fecha_salida && !esFechaValida(fecha_salida)) {
        return res.status(400).json({ error: 'Formato de fecha de salida inválido' });
      }
      // Si no se manda fecha, se usa el momento actual
      camposAActualizar.fecha_salida = fecha_salida || new Date();
    }
 
    // Si solo se agrega una nota (sin cambiar de estado) no hay columnas que actualizar
    const registroActualizado = Object.keys(camposAActualizar).length > 0
      ? await MantenimientoM.actualizar(id, camposAActualizar)
      : registroActual;
    if (!registroActualizado) return res.status(404).json({ error: 'No se pudo actualizar el registro' });
 
    // Cada actualización queda registrada en el seguimiento del mantenimiento
    await MantenimientoM.registrarSeguimiento({
      mantenimiento_id: id,
      estado_anterior:  registroActual.estado,
      estado_nuevo:     estadoNuevo,
      nota:             notaLimpia || null,
      usuario_id:       req.user.numero_control,
    });
 
    if (estadoNuevo === 'Baja') {
      // Baja del mantenimiento = baja del equipo
      await EquiposM.actualizar(registroActual.equipo_id, { estado: 'Baja' });
    } else if (cierra) {
      // El caso se cerró: el equipo sale de mantenimiento (solo si estaba en mantenimiento)
      // Si el equipo sigue asignado a un evento (sin devolver) vuelve a "En Evento", no a "Activo"
      await pool.query(
        `UPDATE equipos
         SET estado = CASE
           WHEN EXISTS (SELECT 1 FROM evento_equipos WHERE equipo_id = $1 AND devuelto = FALSE)
             THEN 'En Evento'
           ELSE 'Activo'
         END
         WHERE id_scomp = $1 AND estado = 'En mantenimiento'`,
        [registroActual.equipo_id]
      );
    }
 
    res.json({
      id:           registroActualizado.id,
      fecha:        fechaISO(registroActualizado.fecha_ingreso),
      fecha_salida: fechaISO(registroActualizado.fecha_salida),
      tipo:         registroActual.tipo,
      problema:     registroActualizado.descripcion,
      acciones:     registroActualizado.acciones,
      responsable:  registroActual.registrado_por || 'No especificado',
      estado:       registroActualizado.estado,
      usuario_id:   registroActual.usuario_id,
    });
  } catch (error) {
    console.error('Error al actualizar mantenimiento:', error);
    res.status(500).json({ error: 'Error al actualizar el mantenimiento' });
  }
};
 
module.exports = {
  obtenerEquiposRequierenAtencion,
  obtenerMantenimientosPorEquipo,
  crearMantenimiento,
  actualizarMantenimiento,
};
 