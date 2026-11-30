const pool = require('../config/db');

const ActividadM = {
  obtenerBitacoraGlobal: async (limit = 10) => {
    // src/models/actividadM.js
const query = `
  -- 1. Traslados
  (SELECT m.fecha, 'TRASLADO' as tipo_actividad, m.motivo as descripcion, 
          e.id_scomp, e.marca, e.modelo, u.username as responsable,
          a_origen.nombre as origen, a_destino.nombre as destino
   FROM movimientos m
   JOIN equipos e ON m.equipo_id = e.id
   JOIN usuarios u ON m.responsable_id = u.id
   LEFT JOIN areas a_origen ON m.origen_id = a_origen.id
   LEFT JOIN areas a_destino ON m.destino_id = a_destino.id)
  
  UNION ALL
  
  -- 2. Mantenimientos
  (SELECT man.fecha_ingreso as fecha, 'MANTENIMIENTO' as tipo_actividad, man.descripcion, 
          e.id_scomp, e.marca, e.modelo, u.username as responsable,
          NULL as origen, NULL as destino
   FROM mantenimiento man
   JOIN equipos e ON man.equipo_id = e.id
   JOIN usuarios u ON man.usuario_id = u.id)

  UNION ALL

  -- 3. Altas y BAJAS (Aquí es donde forzamos que aparezcan)
  (SELECT e.fecha_registro as fecha, 
          CASE WHEN e.estado = 'Baja' THEN 'BAJA' ELSE 'ALTA' END as tipo_actividad,
          CASE WHEN e.estado = 'Baja' THEN 'Equipo retirado por obsolescencia o daño' ELSE 'Ingreso inicial al sistema' END as descripcion,
          e.id_scomp, e.marca, e.modelo, 'Sistema' as responsable,
          NULL as origen, a_ubicacion.nombre as destino
   FROM equipos e
   LEFT JOIN areas a_ubicacion ON e.ubi_id = a_ubicacion.id
   WHERE e.estado = 'Baja' OR e.fecha_registro > NOW() - INTERVAL '15 days')
  
  ORDER BY fecha DESC LIMIT $1;
`;
    const result = await pool.query(query, [limit]);
    return result.rows;
  }
};

module.exports = ActividadM;