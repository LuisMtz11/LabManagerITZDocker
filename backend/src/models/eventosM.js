const pool = require('../config/db');
const MovimientosM = require('./movimientosM');
const ErrorNegocio = require('../middlewares/ErrorNegocios');
 
// Estados a los que puede pasar una solicitud de evento
const TRANSICIONES = {
  Pendiente:  ['Aprobada', 'Rechazada'],
  Aprobada:   ['Finalizada'],
  Rechazada:  [],
  Finalizada: [],
};
 
// Cuántos equipos tiene asignados el evento y cuántos faltan por devolver
const CONTEOS = `
  (SELECT COUNT(*) FROM evento_equipos ee WHERE ee.evento_id = s.id)::int AS equipos_asignados,
  (SELECT COUNT(*) FROM evento_equipos ee WHERE ee.evento_id = s.id AND ee.devuelto = FALSE)::int AS equipos_pendientes
`;
 
const SELECT_EVENTO = `
  SELECT s.*, u.nombre || ' ' || u.apellido_paterno AS solicitante, ${CONTEOS}
  FROM solicitudes_eventos s
  LEFT JOIN usuarios u ON s.usuario_id = u.numero_control
`;
 
const EventosM = {
 
  obtenerTodas: async (filtros = {}) => {
    let query = SELECT_EVENTO;
    const values = [];
    const condiciones = [];
    let contador = 1;
 
    const columnasValidas = ['estado', 'usuario_id'];
 
    for (const [key, value] of Object.entries(filtros)) {
      if (columnasValidas.includes(key) && value !== undefined && value !== '') {
        condiciones.push(`s.${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }
 
    if (condiciones.length > 0) {
      query += ' WHERE ' + condiciones.join(' AND ');
    }
 
    query += ' ORDER BY s.fecha_inicio DESC';
 
    const result = await pool.query(query, values);
    return result.rows;
  },
 
  obtenerPorId: async (id) => {
    const result = await pool.query(`${SELECT_EVENTO} WHERE s.id = $1`, [id]);
    return result.rows[0];
  },
 
  crear: async (solicitud) => {
    const { nombre_evento, descripcion_lugar, fecha_inicio, fecha_fin, cantidad, usuario_id } = solicitud;
    const result = await pool.query(
      `INSERT INTO solicitudes_eventos (nombre_evento, descripcion_lugar, fecha_inicio, fecha_fin, cantidad, usuario_id) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [nombre_evento, descripcion_lugar, fecha_inicio, fecha_fin, cantidad, usuario_id]
    );
    return result.rows[0];
  },
 
  // Edita datos de la solicitud. El estado NO se cambia aquí: se hace con cambiarEstado.
  actualizar: async (id, campos) => {
    const setClause = [];
    const values = [];
    let contador = 1;
 
    const camposPermitidos = ['nombre_evento', 'descripcion_lugar', 'fecha_inicio', 'fecha_fin', 'cantidad'];
 
    for (const [key, value] of Object.entries(campos)) {
      if (camposPermitidos.includes(key) && value !== undefined) {
        setClause.push(`${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }
 
    if (setClause.length === 0) return null;
 
    values.push(id);
    const query = `UPDATE solicitudes_eventos SET ${setClause.join(', ')} WHERE id = $${contador} RETURNING *`;
 
    const result = await pool.query(query, values);
    return result.rows[0];
  },
 
  // Cambia el estado respetando las transiciones permitidas.
  // Finalizar exige que todos los equipos del evento ya hayan sido devueltos.
  cambiarEstado: async (id, nuevoEstado) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
 
      const ev = await client.query(
        'SELECT estado FROM solicitudes_eventos WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (ev.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }
 
      const estadoActual = ev.rows[0].estado;
      if (!(TRANSICIONES[estadoActual] || []).includes(nuevoEstado)) {
        throw new ErrorNegocio(
          `Una solicitud ${estadoActual.toLowerCase()} no puede pasar a ${nuevoEstado.toLowerCase()}.`,
          409
        );
      }
 
      if (nuevoEstado === 'Finalizada') {
        const pend = await client.query(
          'SELECT COUNT(*)::int AS n FROM evento_equipos WHERE evento_id = $1 AND devuelto = FALSE',
          [id]
        );
        if (pend.rows[0].n > 0) {
          throw new ErrorNegocio(
            `No se puede finalizar: faltan ${pend.rows[0].n} equipo(s) por devolver.`,
            409
          );
        }
      }
 
      const result = await client.query(
        'UPDATE solicitudes_eventos SET estado = $1 WHERE id = $2 RETURNING *',
        [nuevoEstado, id]
      );
 
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
 
  eliminar: async (id) => {
    const result = await pool.query('DELETE FROM solicitudes_eventos WHERE id = $1 RETURNING *', [id]);
    return result.rows[0];
  },
 
  // Equipos que cuentan como inventario: todos menos los dados de baja o extraviados.
  // Es el tope de equipos que se puede solicitar para un evento.
  contarEquiposInventario: async () => {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS n FROM equipos WHERE estado NOT IN ('Baja', 'Extraviado')`
    );
    return result.rows[0].n;
  },

  // Equipos disponibles: Activos, sin mantenimiento abierto, sin traslado pendiente y sin evento activo.
  // Es el tope de equipos que se puede solicitar para un evento.
  contarEquiposDisponibles: async () => {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS n
       FROM equipos e
       WHERE e.estado = 'Activo'
         AND NOT EXISTS (
           SELECT 1 FROM mantenimiento mt
           WHERE mt.equipo_id = e.id_scomp AND mt.estado IN ('Pendiente', 'En proceso')
         )
         AND NOT EXISTS (
           SELECT 1 FROM movimientos mv
           WHERE mv.equipo_id = e.id_scomp AND mv.devuelto = FALSE
         )
         AND NOT EXISTS (
           SELECT 1 FROM evento_equipos ee
           WHERE ee.equipo_id = e.id_scomp AND ee.devuelto = FALSE
         )`
    );
    return result.rows[0].n;
  },
 
  // Equipos del evento
 
  contarPendientes: async (evento_id) => {
    const result = await pool.query(
      'SELECT COUNT(*)::int AS n FROM evento_equipos WHERE evento_id = $1 AND devuelto = FALSE',
      [evento_id]
    );
    return result.rows[0].n;
  },
 
  obtenerEquiposPorEvento: async (evento_id) => {
    const query = `
      SELECT
        ev.equipo_id,
        e.id_scomp,
        ma.nombre AS marca,
        mo.nombre AS modelo,
        COALESCE(orig.nombre, 'Externo') AS sacada_de,
        COALESCE(dest.nombre, ev.destino_externo) AS asignada_en,
        ev.destino_especifico,
        ev.devuelto
      FROM evento_equipos ev
      JOIN equipos e ON ev.equipo_id = e.id_scomp
      LEFT JOIN modelos mo ON e.modelo_id = mo.id
      LEFT JOIN marcas  ma ON mo.marca_id = ma.id
      LEFT JOIN areas orig ON ev.origen_id = orig.id
      LEFT JOIN areas dest ON ev.destino_area = dest.id
      WHERE ev.evento_id = $1
      ORDER BY e.id_scomp
    `;
    const result = await pool.query(query, [evento_id]);
    return result.rows;
  },
 
  /**
   * Asigna uno o varios equipos a un evento, todo en UNA sola transacción (todo o nada:
   * si un equipo no cumple las reglas, no se asigna ninguno). Reglas:
   *  1. El evento debe estar Aprobado.
   *  2. Ningún equipo puede estar en otro evento sin devolver.
   *  3. Los equipos deben estar Activos y sin mantenimiento abierto.
   *  4. Se registra un movimiento por equipo (origen real del equipo → destino).
   *  5. Cada equipo pasa a "En Evento" (y a la ubicación destino, que hace el movimiento).
   */
  asignarEquipos: async (datos) => {
    const { evento_id, equipos, destino_area, destino_externo, destino_especifico, responsable_id } = datos;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
 
      // 1. Evento aprobado (se bloquea la fila para que no lo finalicen a la vez)
      const evRes = await client.query(
        `SELECT s.id, s.nombre_evento, s.estado,
                to_char(s.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                u.nombre || ' ' || u.apellido_paterno AS solicitante
         FROM solicitudes_eventos s
         LEFT JOIN usuarios u ON s.usuario_id = u.numero_control
         WHERE s.id = $1
         FOR UPDATE OF s`,
        [evento_id]
      );
      if (evRes.rows.length === 0) throw new ErrorNegocio('El evento no existe.', 404);
      const evento = evRes.rows[0];
 
      if (evento.estado !== 'Aprobada') {
        throw new ErrorNegocio(
          `Solo se pueden asignar equipos a eventos aprobados (este evento está ${evento.estado.toLowerCase()}).`,
          409
        );
      }
 
      const asignaciones = [];
      const movimientos = [];
 
      // Orden fijo: así dos asignaciones simultáneas no se bloquean entre sí
      for (const equipo_id of [...new Set(equipos)].sort()) {
        // Se bloquea el equipo para que dos asignaciones simultáneas no lo tomen a la vez
        const eqRes = await client.query(
          'SELECT estado FROM equipos WHERE id_scomp = $1 FOR UPDATE',
          [equipo_id]
        );
        if (eqRes.rows.length === 0) throw new ErrorNegocio(`El equipo ${equipo_id} no existe.`, 404);
 
        // 2. Un equipo no puede estar en dos eventos a la vez
        const asignado = await client.query(
          `SELECT ee.evento_id, ee.devuelto, s.nombre_evento
           FROM evento_equipos ee
           JOIN solicitudes_eventos s ON s.id = ee.evento_id
           WHERE ee.equipo_id = $1 AND (ee.devuelto = FALSE OR ee.evento_id = $2)
           ORDER BY ee.devuelto
           LIMIT 1`,
          [equipo_id, evento_id]
        );
        if (asignado.rows.length > 0) {
          const a = asignado.rows[0];
          let mensaje;
          if (String(a.evento_id) === String(evento_id)) {
            mensaje = a.devuelto
              ? `El equipo ${equipo_id} ya fue asignado y devuelto en este evento.`
              : `El equipo ${equipo_id} ya está asignado a este evento.`;
          } else {
            mensaje = `El equipo ${equipo_id} ya está asignado al evento "${a.nombre_evento}" y aún no ha sido devuelto.`;
          }
          throw new ErrorNegocio(mensaje, 409);
        }
 
        // 3. Activo y sin mantenimiento abierto
        const estadoEquipo = eqRes.rows[0].estado;
        if (estadoEquipo !== 'Activo') {
          throw new ErrorNegocio(
            `El equipo ${equipo_id} está "${estadoEquipo}"; solo se pueden asignar equipos Activos.`,
            409
          );
        }
        const mant = await client.query(
          `SELECT tipo, estado FROM mantenimiento
           WHERE equipo_id = $1 AND estado IN ('Pendiente', 'En proceso')
           LIMIT 1`,
          [equipo_id]
        );
        if (mant.rows.length > 0) {
          throw new ErrorNegocio(
            `El equipo ${equipo_id} tiene un mantenimiento ${mant.rows[0].tipo.toLowerCase()} ${mant.rows[0].estado.toLowerCase()}. Ciérralo antes de asignarlo a un evento.`,
            409
          );
        }
 
        // 4. Movimiento: el origen sale de la ubicación REAL del equipo, no de lo que mande el formulario
        const movimiento = await MovimientosM.registrarEnTransaccion(client, {
          equipo_id,
          destino_id:               destino_area || null,
          destino_edificio:         destino_externo || null,
          // Un destino interno no lleva salón (lo exige el CHECK de movimientos)
          destino_salon:            destino_area ? null : (destino_especifico || null),
          fecha_movimiento:         null, // hoy
          fecha_retorno_programada: evento.fecha_fin,
          solicitante:              evento.solicitante || evento.nombre_evento,
          motivo:                   `Evento: ${evento.nombre_evento}`,
          responsable_id,
          evento_id,
        });
 
        const asignacion = await client.query(
          `INSERT INTO evento_equipos (evento_id, equipo_id, origen_id, destino_area, destino_externo, destino_especifico)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [evento_id, equipo_id, movimiento.origen_id, destino_area || null, destino_externo || null, destino_especifico || null]
        );
 
        // 5. El equipo queda "En Evento"
        await client.query(`UPDATE equipos SET estado = 'En Evento' WHERE id_scomp = $1`, [equipo_id]);
 
        asignaciones.push(asignacion.rows[0]);
        movimientos.push(movimiento);
      }
 
      await client.query('COMMIT');
      return { asignaciones, movimientos };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
 
  /**
   * Marca un equipo como devuelto: cierra el movimiento del evento (el equipo regresa a su
   * ubicación de origen y queda registrada la fecha y quién lo confirmó) y el equipo vuelve a Activo.
   */
  marcarEquipoDevuelto: async (evento_id, equipo_id, confirmado_por) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
 
      const asig = await client.query(
        `SELECT origen_id, devuelto FROM evento_equipos
         WHERE evento_id = $1 AND equipo_id = $2
         FOR UPDATE`,
        [evento_id, equipo_id]
      );
      if (asig.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }
      if (asig.rows[0].devuelto) {
        throw new ErrorNegocio('Este equipo ya fue marcado como devuelto.', 409);
      }
 
      const mov = await client.query(
        `SELECT id FROM movimientos
         WHERE evento_id = $1 AND equipo_id = $2 AND devuelto = FALSE
         ORDER BY id DESC LIMIT 1`,
        [evento_id, equipo_id]
      );
 
      if (mov.rows.length > 0) {
        await MovimientosM.confirmarDevolucionEnTransaccion(client, mov.rows[0].id, confirmado_por, { permitirEvento: true });
      } else {
        // Asignaciones hechas antes de integrar los movimientos: solo se restaura el área de origen
        await client.query(
          `UPDATE equipos SET ubi_id = $1, ubicacion_externa = NULL WHERE id_scomp = $2`,
          [asig.rows[0].origen_id, equipo_id]
        );
      }
 
      const result = await client.query(
        `UPDATE evento_equipos SET devuelto = TRUE WHERE evento_id = $1 AND equipo_id = $2 RETURNING *`,
        [evento_id, equipo_id]
      );
 
      // Vuelve a Activo solo si seguía "En Evento" (si mientras tanto pasó a mantenimiento o baja, se respeta)
      await client.query(
        `UPDATE equipos SET estado = 'Activo' WHERE id_scomp = $1 AND estado = 'En Evento'`,
        [equipo_id]
      );
 
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};
 
module.exports = EventosM;
 