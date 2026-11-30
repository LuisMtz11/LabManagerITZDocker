const ProgramaMantenimientoM = require('../models/programaMantenimientoM');
const MantenimientoM = require('../models/mantenimientoM');
const pool = require('../config/db');
const obtenerProgramas = async (req, res) => {
  try {
    const filtros = {};
    if (req.query.area_id) filtros.area_id = parseInt(req.query.area_id);
    if (req.query.estado)  filtros.estado  = req.query.estado;
    if (req.query.anio)    filtros.anio    = parseInt(req.query.anio);
    if (req.query.semestre) filtros.semestre = req.query.semestre;

    const programas = await ProgramaMantenimientoM.obtenerTodos(filtros);
    res.json(programas);
  } catch (error) {
    console.error('Error al obtener programas:', error);
    res.status(500).json({ error: 'Error al obtener los programas de mantenimiento' });
  }
};
const crearPrograma = async (req, res) => {
  try {
    if (req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'Solo los administradores pueden crear programas de mantenimiento' });
    }

    const { servicio, tipo, area_id, semestre, anio, fecha_inicio, fecha_fin } = req.body;

    if (!servicio || !tipo || !area_id || !fecha_inicio || !fecha_fin) {
      return res.status(400).json({ error: 'Faltan campos obligatorios: servicio, tipo, area_id, fecha_inicio, fecha_fin' });
    }

    const fechaInicio = new Date(fecha_inicio);
    const fechaFin    = new Date(fecha_fin);
    if (isNaN(fechaInicio.getTime()) || isNaN(fechaFin.getTime())) {
      return res.status(400).json({ error: 'Formato de fecha inválido' });
    }
    if (fechaFin < fechaInicio) {
      return res.status(400).json({ error: 'La fecha de fin debe ser posterior a la fecha de inicio' });
    }

    const programa = await ProgramaMantenimientoM.crear({
      servicio,
      tipo,
      area_id:    parseInt(area_id),
      semestre:   semestre || null,
      anio:       anio ? parseInt(anio) : new Date().getFullYear(),
      fecha_inicio: fechaInicio,
      fecha_fin:    fechaFin,
      creado_por:   req.user.numero_control,
    });

    res.status(201).json(programa);
  } catch (error) {
    console.error('Error al crear programa:', error);
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Semestre inválido o fechas incorrectas' });
    }
    res.status(500).json({ error: 'Error al crear el programa de mantenimiento' });
  }
};
const actualizarMantenimiento = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });

    const registroActual = await MantenimientoM.obtenerPorId(id);
    if (!registroActual) return res.status(404).json({ error: 'Registro no encontrado' });

    if (req.user.rol !== 'admin' && registroActual.usuario_id !== req.user.numero_control) {
      return res.status(403).json({ error: 'Solo puedes actualizar tus propios registros de mantenimiento' });
    }

    const { estado, acciones, fecha_salida, dar_de_baja } = req.body;
    const camposAActualizar = {};
    if (estado       !== undefined) camposAActualizar.estado       = estado;
    if (acciones     !== undefined) camposAActualizar.acciones     = acciones;
    if (fecha_salida !== undefined) {
      camposAActualizar.fecha_salida = fecha_salida ? new Date(fecha_salida) : null;
    }

    const registroActualizado = await MantenimientoM.actualizar(id, camposAActualizar);
    if (!registroActualizado) return res.status(404).json({ error: 'No se pudo actualizar el registro' });

    if (dar_de_baja) {
      await EquiposM.actualizar(registroActual.equipo_id, { estado: 'Baja' });
    } else if (
      registroActual.tipo === 'Correctivo' &&
      estado === 'Resuelto' &&
      registroActual.estado !== 'Resuelto'
    ) {
      await EquiposM.actualizar(registroActual.equipo_id, { estado: 'Activo' });
    }

    res.json({
      id:           registroActualizado.id,
      fecha:        registroActualizado.fecha_ingreso
                      ? new Date(registroActualizado.fecha_ingreso).toISOString().split('T')[0]
                      : null,
      fecha_salida: registroActualizado.fecha_salida
                      ? new Date(registroActualizado.fecha_salida).toISOString().split('T')[0]
                      : null,
      tipo:         registroActual.tipo,
      problema:     registroActualizado.descripcion,
      acciones:     registroActualizado.acciones,
      responsable:  registroActual.registrado_por || 'No especificado',
      estado:       registroActualizado.estado,
      usuario_id:   registroActual.usuario_id,
    });
  } catch (error) {
    console.error('Error al actualizar mantenimiento:', error);
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Estado inválido para el mantenimiento' });
    }
    res.status(500).json({ error: 'Error al actualizar el mantenimiento' });
  }
};
const completarPrograma = async (req, res) => {
  try {
    if (req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'Solo los administradores pueden completar programas de mantenimiento' });
    }

    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });

    const programa = await ProgramaMantenimientoM.obtenerPorId(id);
    if (!programa) return res.status(404).json({ error: 'Programa no encontrado' });
    if (programa.estado === 'Completado') {
      return res.status(400).json({ error: 'Este programa ya fue completado' });
    }

    const equiposResult = await pool.query(
      'SELECT id_scomp FROM equipos WHERE ubi_id = $1',
      [programa.area_id]
    );
    const equipos = equiposResult.rows;

    if (equipos.length === 0) {
      return res.status(400).json({ error: 'No hay equipos registrados en esta área' });
    }

    const accionesTexto = req.body.acciones || `Mantenimiento programado: ${programa.servicio}`;
    const fechaIngreso  = new Date(programa.fecha_inicio);

    const registros = [];
    for (const equipo of equipos) {
      const registro = await MantenimientoM.crear({
        equipo_id:    equipo.id_scomp,
        tipo:         programa.tipo,
        descripcion:  programa.servicio,
        acciones:     accionesTexto,
        fecha_ingreso: fechaIngreso,
        usuario_id:   req.user.numero_control,
        estado:       'Resuelto',
      });
      registros.push(registro);
    }

    const programaCompletado = await ProgramaMantenimientoM.completar(id);

    res.json({
      programa:          programaCompletado,
      registros_creados: registros.length,
      message:           `Se crearon ${registros.length} registros de mantenimiento`,
    });
  } catch (error) {
    console.error('Error al completar programa:', error);
    res.status(500).json({ error: 'Error al completar el programa de mantenimiento' });
  }
};

const obtenerNotificaciones = async (req, res) => {
  try {
    const programas = await ProgramaMantenimientoM.proximosVencer(5);

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const notificaciones = programas.map(p => {
      const fechaInicio = new Date(p.fecha_inicio);
      fechaInicio.setHours(0, 0, 0, 0);
      const diasRestantes = Math.round((fechaInicio - hoy) / (1000 * 60 * 60 * 24));

      return {
        ...p,
        dias_restantes: diasRestantes,
        urgencia: diasRestantes === 0 ? 'hoy'
                : diasRestantes === 1 ? 'manana'
                : diasRestantes <= 3  ? 'pronto'
                :                       'proximo',
      };
    });

    res.json(notificaciones);
  } catch (error) {
    console.error('Error al obtener notificaciones:', error);
    res.status(500).json({ error: 'Error al obtener las notificaciones' });
  }
};

module.exports = {
  obtenerProgramas,
  crearPrograma,
  completarPrograma,
  obtenerNotificaciones,
};