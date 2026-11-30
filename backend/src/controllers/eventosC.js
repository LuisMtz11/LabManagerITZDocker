const EventosM = require('../models/eventosM');
 
const ESTADOS_EVENTO = ['Pendiente', 'Aprobada', 'Rechazada', 'Finalizada'];
 
/* ── helpers ── */
const soloAdmin = (req, res) => {
  if (req.user.rol !== 'admin') {
    res.status(403).json({ error: 'Acceso denegado. Solo administradores.' });
    return false;
  }
  return true;
};
 
// Aprobar o rechazar: solo admin. Finalizar: admin o servicio.
const puedeCambiarA = (rol, estado) =>
  estado === 'Finalizada' ? ['admin', 'servicio'].includes(rol) : rol === 'admin';
 
// Responde con el mensaje y código de una regla de negocio; devuelve false si el error es otro
const responderErrorNegocio = (error, res) => {
  if (error.status) {
    res.status(error.status).json({ error: error.message });
    return true;
  }
  return false;
};
 
/* ── Solicitudes de evento ── */
const obtenerEventos = async (req, res) => {
  try {
    const eventos = await EventosM.obtenerTodas(req.query);
    res.json(eventos);
  } catch (error) {
    console.error('Error al obtener eventos:', error);
    res.status(500).json({ error: 'Error al obtener solicitudes de eventos' });
  }
};

const obtenerDisponibilidadEquipos = async (req, res) => {
  try {
    const disponibles = await EventosM.contarEquiposDisponibles();
    res.json({ disponibles });
  } catch (error) {
    console.error('Error al verificar disponibilidad de equipos:', error);
    res.status(500).json({ error: 'Error al verificar la disponibilidad de equipos' });
  }
};
 
const obtenerEventoPorId = async (req, res) => {
  try {
    const evento = await EventosM.obtenerPorId(req.params.id);
    if (!evento) return res.status(404).json({ error: 'Evento no encontrado' });
    res.json(evento);
  } catch (error) {
    console.error('Error al obtener evento:', error);
    res.status(500).json({ error: 'Error al obtener el evento' });
  }
};
 
const crearEvento = async (req, res) => {
  try {
    const { nombre_evento, descripcion_lugar, fecha_inicio, fecha_fin, cantidad } = req.body;
 
    if (!nombre_evento || !fecha_inicio || !fecha_fin) {
      return res.status(400).json({ error: 'nombre_evento, fecha_inicio y fecha_fin son obligatorios' });
    }
    if (fecha_fin < fecha_inicio) {
      return res.status(400).json({ error: 'La fecha fin no puede ser anterior a la fecha de inicio' });
    }
    const cant = Number(cantidad);
    if (!Number.isInteger(cant) || cant < 1) {
      return res.status(400).json({ error: 'La cantidad de equipos debe ser un número entero mayor a 0' });
    }
    const enInventario = await EventosM.contarEquiposInventario();
    if (cant > enInventario) {
      return res.status(400).json({
        error: `Solicitas ${cant} equipos, pero en inventario solo hay ${enInventario}.`,
      });
    }
 
    const nuevoEvento = await EventosM.crear({
      nombre_evento,
      descripcion_lugar,
      fecha_inicio,
      fecha_fin,
      cantidad: cant,
      usuario_id: req.user.numero_control,
    });
 
    res.status(201).json(nuevoEvento);
  } catch (error) {
    console.error('Error al crear evento:', error);
    res.status(500).json({ error: 'Error al crear la solicitud de evento' });
  }
};
 
const actualizarEvento = async (req, res) => {
  try {
    const eventoExistente = await EventosM.obtenerPorId(req.params.id);
    if (!eventoExistente) return res.status(404).json({ error: 'Evento no encontrado' });
 
    const { estado, ...resto } = req.body;
    let resultado = null;
 
    // Si se edita la cantidad, rige la misma regla que al crear la solicitud
    if (resto.cantidad !== undefined) {
      const cant = Number(resto.cantidad);
      if (!Number.isInteger(cant) || cant < 1) {
        return res.status(400).json({ error: 'La cantidad de equipos debe ser un número entero mayor a 0' });
      }
      const enInventario = await EventosM.contarEquiposInventario();
      if (cant > enInventario) {
        return res.status(400).json({
          error: `Solicitas ${cant} equipos, pero en inventario solo hay ${enInventario}.`,
        });
      }
      resto.cantidad = cant;
    }
 
    // Cambio de estado: validado por rol y por las transiciones permitidas
    if (estado !== undefined && estado !== eventoExistente.estado) {
      if (!ESTADOS_EVENTO.includes(estado)) {
        return res.status(400).json({ error: 'Estado de evento inválido' });
      }
      if (!puedeCambiarA(req.user.rol, estado)) {
        return res.status(403).json({
          error: estado === 'Finalizada'
            ? 'Solo administradores o personal de servicio pueden finalizar un evento'
            : 'Solo administradores pueden aprobar o rechazar solicitudes',
        });
      }
      resultado = await EventosM.cambiarEstado(req.params.id, estado);
    }
 
    // Edición de otros campos
    const editado = await EventosM.actualizar(req.params.id, resto);
    if (editado) resultado = { ...(resultado || {}), ...editado };
 
    if (!resultado) return res.status(400).json({ error: 'Sin cambios válidos' });
    res.json(resultado);
  } catch (error) {
    if (responderErrorNegocio(error, res)) return;
    console.error('Error al actualizar evento:', error);
    res.status(500).json({ error: 'Error al actualizar el evento' });
  }
};
 
const eliminarEvento = async (req, res) => {
  try {
    if (!soloAdmin(req, res)) return;
 
    // Si quedan equipos sin devolver, borrar el evento los dejaría "En Evento" para siempre
    const pendientes = await EventosM.contarPendientes(req.params.id);
    if (pendientes > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: hay ${pendientes} equipo(s) sin devolver. Devuélvelos primero.`,
      });
    }
 
    const eventoEliminado = await EventosM.eliminar(req.params.id);
    if (!eventoEliminado) return res.status(404).json({ error: 'Evento no encontrado' });
    res.json({ message: 'Evento eliminado correctamente', evento: eventoEliminado });
  } catch (error) {
    console.error('Error al eliminar evento:', error);
    res.status(500).json({ error: 'Error al eliminar el evento' });
  }
};
 
/* ── Equipos del evento ── */
const obtenerEquiposDeEvento = async (req, res) => {
  try {
    const equipos = await EventosM.obtenerEquiposPorEvento(req.params.id);
    res.json(equipos);
  } catch (error) {
    console.error('Error al obtener equipos del evento:', error);
    res.status(500).json({ error: 'Error al obtener equipos del evento' });
  }
};
 
const asignarEquipoAEvento = async (req, res) => {
  try {
    if (req.user.rol === 'auxiliar') {
      return res.status(403).json({ error: 'Los auxiliares no pueden asignar equipos a eventos' });
    }
 
    // Acepta un solo equipo (equipo_id) o varios (equipos: [...])
    const { equipo_id, equipos, destino_area, destino_externo, destino_especifico } = req.body;
    const lista = [...new Set((Array.isArray(equipos) ? equipos : [equipo_id]).filter(Boolean))];
    if (lista.length === 0) {
      return res.status(400).json({ error: 'Selecciona al menos un equipo' });
    }
    if (lista.length > 100) {
      return res.status(400).json({ error: 'Máximo 100 equipos por asignación' });
    }
 
    // El destino es un laboratorio (interno) o un lugar externo, pero no ambos
    const externo = typeof destino_externo === 'string' ? destino_externo.trim() : '';
    const especifico = typeof destino_especifico === 'string' ? destino_especifico.trim() : '';
    if (!!destino_area === !!externo) {
      return res.status(400).json({ error: 'Indica un laboratorio o un destino externo (solo uno de los dos)' });
    }
    if (externo.length > 100) {
      return res.status(400).json({ error: 'El destino externo no puede pasar de 100 caracteres' });
    }
    if (especifico.length > 50) {
      return res.status(400).json({ error: 'La especificación no puede pasar de 50 caracteres' });
    }
 
    const resultado = await EventosM.asignarEquipos({
      evento_id: req.params.id,
      equipos: lista,
      destino_area: destino_area ? Number(destino_area) : null,
      destino_externo: externo || null,
      destino_especifico: especifico || null,
      responsable_id: req.user.numero_control,
    });
 
    res.status(201).json(resultado);
  } catch (error) {
    if (responderErrorNegocio(error, res)) return;
    console.error('Error al asignar equipo:', error);
    if (error.code === '23505') {
      return res.status(409).json({
        error: error.constraint === 'idx_equipo_en_un_evento'
          ? 'El equipo ya está asignado a otro evento y aún no ha sido devuelto.'
          : 'El equipo ya está asignado a este evento.',
      });
    }
    if (error.code === '23503') {
      return res.status(404).json({ error: 'El equipo o el evento no existe' });
    }
    res.status(500).json({ error: 'Error al asignar equipo al evento' });
  }
};
 
const marcarEquipoDevuelto = async (req, res) => {
  try {
    if (req.user.rol === 'auxiliar') {
      return res.status(403).json({ error: 'Los auxiliares no pueden confirmar devoluciones' });
    }
 
    const { id, equipo_id } = req.params;
    const resultado = await EventosM.marcarEquipoDevuelto(id, equipo_id, req.user.numero_control);
    if (!resultado) return res.status(404).json({ error: 'Asignación no encontrada' });
    res.json({ message: 'Equipo marcado como devuelto', asignacion: resultado });
  } catch (error) {
    if (responderErrorNegocio(error, res)) return;
    console.error('Error al marcar equipo devuelto:', error);
    res.status(500).json({ error: 'Error al actualizar el estado del equipo' });
  }
};
 const sinAuxiliares = (handler) => (req, res, next) => {
  if (req.user?.rol === 'auxiliar') {
    return res.status(403).json({ error: 'Acceso denegado. Los auxiliares no tienen acceso al módulo de eventos.' });
  }
  return handler(req, res, next);
};
module.exports = {
  obtenerEventos,
  obtenerDisponibilidadEquipos,
  obtenerEventoPorId,
  crearEvento,
  actualizarEvento,
  eliminarEvento,
  obtenerEquiposDeEvento,
  asignarEquipoAEvento,
  marcarEquipoDevuelto,
};
 