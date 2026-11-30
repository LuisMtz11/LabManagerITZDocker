const pool = require('../config/db');
const ErrorNegocio = require('../middlewares/ErrorNegocios');
 
const MovimientosM = {
  /**
   * Registra UN movimiento dentro de una transacción que ya está abierta.
   * La usan `registrar` (varios equipos) y los eventos (un equipo a la vez).
   * Bloquea la fila del equipo para que dos peticiones simultáneas no lo muevan a la vez.
   *
   * datos = {
   *   equipo_id, destino_id | null, destino_edificio | null, destino_salon | null,
   *   fecha_movimiento | null (si es null se usa la fecha de hoy),
   *   fecha_retorno_programada | null, solicitante, motivo, responsable_id,
   *   evento_id | null   // si el movimiento nace de una asignación a un evento
   * }
   */
  registrarEnTransaccion: async (client, datos) => {
    const {
      equipo_id, destino_id, destino_edificio, destino_salon,
      fecha_movimiento, fecha_retorno_programada, solicitante, motivo, responsable_id, evento_id,
    } = datos;
 
    const eqResult = await client.query(
      'SELECT ubi_id, ubicacion_externa, estado FROM equipos WHERE id_scomp = $1 FOR UPDATE',
      [equipo_id]
    );
    if (eqResult.rows.length === 0) {
      throw new ErrorNegocio(`El equipo ${equipo_id} no existe.`, 404);
    }
    const { 
      ubi_id: origenAreaActual, 
      ubicacion_externa: origenExternoActual, 
      estado // <--- Extraemos el estado
    } = eqResult.rows[0];

    // Evitar movimiento si está en mantenimiento (o de baja)
    if (estado === 'En mantenimiento') {
      throw new ErrorNegocio(
        `El equipo ${equipo_id} se encuentra en mantenimiento y no puede ser movido ni prestado.`,
        409
      );
    }
    
    //  bloquear si el equipo está dado de baja
    if (estado === 'Baja') {
      throw new ErrorNegocio(
        `El equipo ${equipo_id} está dado de baja.`,
        409
      );
    }
    // Bloquear si hay un movimiento pendiente de devolución
    const pendienteResult = await client.query(
      'SELECT id FROM movimientos WHERE equipo_id = $1 AND devuelto = FALSE LIMIT 1',
      [equipo_id]
    );
    if (pendienteResult.rows.length > 0) {
      throw new ErrorNegocio(
        `El equipo ${equipo_id} tiene un movimiento pendiente de confirmar devolución. Debes confirmarlo antes de volver a moverlo.`,
        409
      );
    }
 
    // Formato Edificio-Salón, igual que se muestra en los historiales
    const ubicacionExternaDestino = destino_edificio
      ? `${destino_edificio}${destino_salon ? '-' + destino_salon : ''}`
      : null;
 
    const mismaAreaDestino = destino_id && origenAreaActual === destino_id;
    const mismoExternoDestino =
      destino_edificio && origenExternoActual && origenExternoActual === ubicacionExternaDestino;
 
    if (mismaAreaDestino || mismoExternoDestino) {
      throw new ErrorNegocio(`El equipo ${equipo_id} ya se encuentra en el destino seleccionado.`);
    }
 
    const movResult = await client.query(
      `INSERT INTO movimientos
        (equipo_id, origen_id, origen_externo, destino_id, destino_edificio, destino_salon,
         responsable_id, fecha_movimiento, fecha_retorno_programada, solicitante, motivo, evento_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10,$11,$12)
       RETURNING *`,
      [
        equipo_id,
        origenAreaActual,
        origenExternoActual,
        destino_id || null,
        destino_edificio || null,
        destino_salon || null,
        responsable_id,
        fecha_movimiento || null,
        fecha_retorno_programada || null,
        solicitante,
        motivo,
        evento_id || null,
      ]
    );
 
    await client.query(
      `UPDATE equipos SET ubi_id = $1, ubicacion_externa = $2 WHERE id_scomp = $3`,
      [destino_id || null, ubicacionExternaDestino, equipo_id]
    );
 
    return movResult.rows[0];
  },
 
  /**
   * Registra uno o varios movimientos (un equipo = una fila) en una sola transacción.
   * Si algo falla para cualquier equipo, no se guarda nada (todo o nada).
   *
   * datos = {
   *   equipos: ['SCOMP-0001', 'SCOMP-0002', ...],
   *   destino_id: 5 | null,                   // si el destino es un área del catálogo
   *   destino_edificio: 'Edificio 8' | null,  // si el destino es externo
   *   destino_salon: 'Salón 5' | null,
   *   fecha_movimiento: '2026-10-01',
   *   fecha_retorno_programada: '2026-10-15' | null,
   *   solicitante: 'Juan Pérez',
   *   motivo: 'Préstamo para evento X',
   *   responsable_id: '00000001'              // usuario que confirma, viene del token
   * }
   */
  registrar: async (datos) => {
    const { equipos, ...resto } = datos;
 
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
 
      const movimientosCreados = [];
      for (const equipo_id of equipos) {
        const mov = await MovimientosM.registrarEnTransaccion(client, { ...resto, equipo_id });
        movimientosCreados.push(mov);
      }
 
      await client.query('COMMIT');
      return movimientosCreados;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
 
  obtenerTodos: async () => {
    const query = `
      SELECT 
        m.id,
        m.fecha,
        m.fecha_movimiento,
        m.fecha_retorno_programada,
        m.fecha_retorno_real,
        m.solicitante,
        m.motivo,
        m.devuelto,
        m.evento_id,
        ev.nombre_evento                               AS evento,
        e.id_scomp,
        e.no_serie,
        ma.nombre AS marca,
        mo.nombre AS modelo,
        COALESCE(a_origen.nombre, m.origen_externo)   AS origen,
        COALESCE(a_destino.nombre, m.destino_edificio || COALESCE('-' || m.destino_salon, '')) AS destino,
        (ur.nombre || ' ' || ur.apellido_paterno)      AS responsable,
        (ud.nombre || ' ' || ud.apellido_paterno)      AS confirmado_por
      FROM movimientos m
      LEFT JOIN equipos  e         ON m.equipo_id          = e.id_scomp
      LEFT JOIN modelos  mo        ON e.modelo_id          = mo.id
      LEFT JOIN marcas   ma        ON mo.marca_id          = ma.id
      LEFT JOIN areas    a_origen  ON m.origen_id          = a_origen.id
      LEFT JOIN areas    a_destino ON m.destino_id         = a_destino.id
      LEFT JOIN usuarios ur        ON m.responsable_id     = ur.numero_control
      LEFT JOIN usuarios ud        ON m.confirmado_devolucion_por = ud.numero_control
      LEFT JOIN solicitudes_eventos ev ON m.evento_id      = ev.id
      ORDER BY m.fecha DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  },
 
  obtenerPorEquipo: async (equipo_id) => {
    const query = `
      SELECT 
        m.id,
        m.fecha,
        m.fecha_movimiento,
        m.fecha_retorno_programada,
        m.fecha_retorno_real,
        m.solicitante,
        m.motivo,
        m.devuelto,
        m.evento_id,
        ev.nombre_evento AS evento,
        COALESCE(a_origen.nombre, m.origen_externo)   AS origen,
        COALESCE(a_destino.nombre, m.destino_edificio || COALESCE('-' || m.destino_salon, '')) AS destino,
        (ur.nombre || ' ' || ur.apellido_paterno) AS responsable
      FROM movimientos m
      LEFT JOIN areas    a_origen  ON m.origen_id      = a_origen.id
      LEFT JOIN areas    a_destino ON m.destino_id     = a_destino.id
      LEFT JOIN usuarios ur        ON m.responsable_id = ur.numero_control
      LEFT JOIN solicitudes_eventos ev ON m.evento_id  = ev.id
      WHERE m.equipo_id = $1
      ORDER BY m.fecha DESC
    `;
    const result = await pool.query(query, [equipo_id]);
    return result.rows;
  },
 
  /**
   * Marca un movimiento como devuelto dentro de una transacción ya abierta: regresa el equipo
   * a su ubicación de ORIGEN y registra quién confirmó.
   * Los movimientos que nacen de un evento solo se cierran desde el evento (permitirEvento: true),
   * para que el evento y el estado del equipo no queden desincronizados.
   */
  confirmarDevolucionEnTransaccion: async (client, movimiento_id, confirmado_por, { permitirEvento = false } = {}) => {
    const movResult = await client.query(
      'SELECT * FROM movimientos WHERE id = $1 FOR UPDATE',
      [movimiento_id]
    );
    if (movResult.rows.length === 0) {
      throw new ErrorNegocio('Movimiento no encontrado.', 404);
    }
    const mov = movResult.rows[0];
 
    if (mov.devuelto) {
      throw new ErrorNegocio('Este movimiento ya fue marcado como devuelto.', 409);
    }
    if (mov.evento_id && !permitirEvento) {
      throw new ErrorNegocio(
        'Este movimiento pertenece a un evento. Registra la devolución desde la pantalla del evento.',
        409
      );
    }
 
    // Regresa el equipo a la ubicación que tenía ANTES de este movimiento
    await client.query(
      `UPDATE equipos SET ubi_id = $1, ubicacion_externa = $2 WHERE id_scomp = $3`,
      [mov.origen_id, mov.origen_externo, mov.equipo_id]
    );
 
    const result = await client.query(
      `UPDATE movimientos
       SET devuelto = TRUE, fecha_retorno_real = NOW(), confirmado_devolucion_por = $1
       WHERE id = $2
       RETURNING *`,
      [confirmado_por, movimiento_id]
    );
    return result.rows[0];
  },
 
  confirmarDevolucion: async (movimiento_id, confirmado_por) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const movimiento = await MovimientosM.confirmarDevolucionEnTransaccion(client, movimiento_id, confirmado_por);
      await client.query('COMMIT');
      return movimiento;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};
 
module.exports = MovimientosM;
 