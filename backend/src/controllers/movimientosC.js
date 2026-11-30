const MovimientosM = require('../models/movimientosM');

const movimientosC = {
  registrarMovimiento: async (req, res) => {
    try {
      const {
        equipos, destino_id, destino_edificio, destino_salon,
        fecha_movimiento, fecha_retorno_programada, solicitante, motivo
      } = req.body;

      // El responsable del movimiento es SIEMPRE el usuario autenticado, nunca viene del formulario
      const responsable_id = req.user.numero_control;

      if (!Array.isArray(equipos) || equipos.length === 0) {
        return res.status(400).json({ error: 'Debe seleccionar al menos un equipo.' });
      }
      if (!destino_id && !destino_edificio) {
        return res.status(400).json({ error: 'Debe indicar un laboratorio o un edificio de destino.' });
      }
      if (!fecha_movimiento || !solicitante?.trim() || !motivo?.trim()) {
        return res.status(400).json({ error: 'Fecha, solicitante y motivo son obligatorios.' });
      }

      const movimientosCreados = await MovimientosM.registrar({
        equipos,
        destino_id: destino_id || null,
        destino_edificio: destino_edificio || null,
        destino_salon: destino_salon || null,
        fecha_movimiento,
        fecha_retorno_programada: fecha_retorno_programada || null,
        solicitante: solicitante.trim(),
        motivo: motivo.trim(),
        responsable_id,
      });

      res.status(201).json({
        mensaje: `${movimientosCreados.length} movimiento(s) registrado(s) correctamente.`,
        movimientos: movimientosCreados,
      });

    } catch (error) {
      console.error('Error al registrar movimiento:', error.message);
      res.status(400).json({ error: error.message || 'Error al registrar el movimiento.' });
    }
  },

  obtenerMovimientos: async (req, res) => {
    try {
      const movimientos = await MovimientosM.obtenerTodos();
      res.status(200).json(movimientos);
    } catch (error) {
      console.error('Error al obtener movimientos:', error);
      res.status(500).json({ error: 'Error al obtener la bitácora de movimientos.' });
    }
  },

  obtenerHistorialEquipo: async (req, res) => {
    try {
      const { id } = req.params;
      const historial = await MovimientosM.obtenerPorEquipo(id);
      res.status(200).json(historial);
    } catch (error) {
      console.error('Error al obtener historial del equipo:', error);
      res.status(500).json({ error: 'Error al obtener el historial del equipo.' });
    }
  },

  confirmarDevolucion: async (req, res) => {
    try {
      const { id } = req.params;
      const confirmado_por = req.user.numero_control;

      const movimiento = await MovimientosM.confirmarDevolucion(id, confirmado_por);
      res.status(200).json({
        mensaje: 'Devolución confirmada. El equipo regresó a su ubicación original.',
        movimiento,
      });
    } catch (error) {
      console.error('Error al confirmar devolución:', error.message);
      res.status(400).json({ error: error.message || 'Error al confirmar la devolución.' });
    }
  },
};

module.exports = movimientosC;