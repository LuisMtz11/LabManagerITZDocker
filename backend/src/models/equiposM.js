const pool = require('../config/db');
 
// Helper interno para garantizar formato 'SCOMP-0000'
const formatearScomp = (entrada) => {
  if (!entrada) return null;
  const digitos = String(entrada).replace(/\D/g, '');
  if (!digitos) return entrada; 
  const numeroPadded = digitos.padStart(4, '0').slice(-4);
  return `SCOMP-${numeroPadded}`;
};
 
const EquiposM = {
  formatearScomp,
 
obtenerTodos: async (filtros = {}) => {
  let query = `
    SELECT 
      e.*, 
      m.nombre AS modelo,
      m.nombre AS modelo_nombre,
      ma.id AS marca_id,
      ma.nombre AS marca,
      ma.nombre AS marca_nombre,
      a_pertenece.nombre AS area_pertenencia, 
      -- Ubicación actual: el área del laboratorio o, si el equipo salió, su ubicación externa (Edificio-Salón)
      COALESCE(a_ubicacion.nombre, e.ubicacion_externa) AS area_actual,
      mov_pendiente.id                        AS movimiento_pendiente_id,
      mov_pendiente.fecha_retorno_programada  AS fecha_retorno_programada,
      CASE
        WHEN mov_pendiente.id IS NULL THEN NULL
        WHEN mov_pendiente.fecha_retorno_programada IS NOT NULL
             AND mov_pendiente.fecha_retorno_programada < CURRENT_DATE THEN 'vencido'
        ELSE 'pendiente'
      END AS estado_traslado,
      EXISTS (
        SELECT 1 FROM mantenimiento mt
        WHERE mt.equipo_id = e.id_scomp AND mt.estado IN ('Pendiente', 'En proceso')
      ) AS mantenimiento_abierto
    FROM equipos e
    INNER JOIN modelos m ON e.modelo_id = m.id
    INNER JOIN marcas ma ON m.marca_id = ma.id
    LEFT JOIN areas a_pertenece ON e.area_id = a_pertenece.id
    LEFT JOIN areas a_ubicacion ON e.ubi_id = a_ubicacion.id
    LEFT JOIN LATERAL (
      SELECT mv.id, mv.fecha_retorno_programada
      FROM movimientos mv
      WHERE mv.equipo_id = e.id_scomp AND mv.devuelto = FALSE
      ORDER BY mv.fecha DESC
      LIMIT 1
    ) mov_pendiente ON TRUE
  `;
  const values = [];
  const condiciones = [];
  let contador = 1;
 
  const columnasValidas = ['id_scomp', 'no_inventario', 'no_serie', 'no_sep', 'estado', 'modelo_id', 'marca_id', 'area_id', 'ubi_id'];
 
  for (const [key, value] of Object.entries(filtros)) {
    if (columnasValidas.includes(key) && value !== undefined && value !== '') {
      if (key === 'id_scomp') {
        condiciones.push(`e.${key} ILIKE $${contador}`);
        values.push(`%${value}%`);
      } else if (key === 'marca_id') {
        condiciones.push(`ma.id = $${contador}`);
        values.push(value);
      } else {
        condiciones.push(`e.${key} = $${contador}`);
        values.push(value);
      }
      contador++;
    }
  }
 
  if (condiciones.length > 0) {
    query += ' WHERE ' + condiciones.join(' AND ');
  }
 
  query += ' ORDER BY e.id_scomp ASC';
 
  const result = await pool.query(query, values);
  return result.rows;
},
 
  obtenerPorId: async (id_scomp) => {
    const scompClave = formatearScomp(id_scomp);
    // Se devuelven marca/modelo con los dos nombres (marca y marca_nombre, modelo y modelo_nombre)
    // porque unas pantallas usan uno y otras el otro.
    const query = `
      SELECT 
        e.*, 
        m.nombre AS modelo,
        m.nombre AS modelo_nombre,
        ma.id AS marca_id,
        ma.nombre AS marca,
        ma.nombre AS marca_nombre,
        a_pertenece.nombre AS area_pertenencia, 
        COALESCE(a_ubicacion.nombre, e.ubicacion_externa) AS area_actual 
      FROM equipos e
      INNER JOIN modelos m ON e.modelo_id = m.id
      INNER JOIN marcas ma ON m.marca_id = ma.id
      LEFT JOIN areas a_pertenece ON e.area_id = a_pertenece.id
      LEFT JOIN areas a_ubicacion ON e.ubi_id = a_ubicacion.id
      WHERE e.id_scomp = $1
    `;
    const result = await pool.query(query, [scompClave]);
    return result.rows[0];
  },
 
  crear: async (equipo) => {
    const { id_scomp, no_inventario, no_serie, no_sep, modelo_id, estado, area_id, ubi_id } = equipo;
    const scompFinal = formatearScomp(id_scomp);

    const result = await pool.query(
      `INSERT INTO equipos 
      (id_scomp, no_inventario, no_serie, no_sep, modelo_id, estado, area_id, ubi_id) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        scompFinal, 
        no_inventario || null, 
        no_serie || null, 
        no_sep || null, 
        modelo_id, 
        estado || 'Activo', 
        area_id || null, 
        ubi_id || area_id || null   // ← si no viene ubi_id, usa el mismo area_id
      ]
    );
    return result.rows[0];
  },
 
  // campos.id_scomp, si viene, se toma como el NUEVO id_scomp (renombrar la PK).
  // El resto de columnas se actualiza normalmente.
  actualizar: async (id_scomp, campos) => {
    const scompClave = formatearScomp(id_scomp);
    const setClause = [];
    const values = [];
    let contador = 1;
 
    // 'marca' y 'modelo' nunca se guardan como columnas (son texto derivado del catálogo).
    // 'fecha_registro' no se debe modificar manualmente.
    const camposProhibidos = ['fecha_registro', 'marca', 'modelo'];
 
    for (const [key, value] of Object.entries(campos)) {
      if (key === 'id_scomp') continue; // se maneja aparte, abajo
      if (!camposProhibidos.includes(key) && value !== undefined) {
        setClause.push(`${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }
 
    // Si viene un nuevo id_scomp y es distinto al actual, se agrega al SET.
    // Gracias a ON UPDATE CASCADE en las FK, esto propaga el cambio
    // a perifericos, mantenimiento, movimientos y evento_equipos.
    if (campos.id_scomp !== undefined) {
      const nuevoScomp = formatearScomp(campos.id_scomp);
      if (nuevoScomp && nuevoScomp !== scompClave) {
        setClause.push(`id_scomp = $${contador}`);
        values.push(nuevoScomp);
        contador++;
      }
    }
 
    if (setClause.length === 0) return null;
 
    values.push(scompClave);
    const query = `UPDATE equipos SET ${setClause.join(', ')} WHERE id_scomp = $${contador} RETURNING *`;
 
    const result = await pool.query(query, values);
    return result.rows[0];
  },
 
  eliminar: async (id_scomp) => {
    const scompClave = formatearScomp(id_scomp);
    const result = await pool.query('DELETE FROM equipos WHERE id_scomp = $1 RETURNING *', [scompClave]);
    return result.rows[0];
  }
};
 
module.exports = EquiposM