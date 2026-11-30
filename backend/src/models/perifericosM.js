const pool = require('../config/db');
const { formatearScomp } = require('./equiposM');

const SCOMP_REGEX = /^SCOMP-[0-9]{4}$/;
const ESTADOS_PERIFERICO = ['Activo', 'En mantenimiento', 'Inactivo', 'Baja', 'Extraviado'];
const ESTADOS_INCIDENCIA = ['Pendiente', 'En proceso', 'Resuelto', 'Cancelado'];
const TIPOS_ESTANDAR = new Map([
  ['monitor', 'Monitor'],
  ['teclado', 'Teclado'],
  ['mouse', 'Mouse'],
]);
const ESTADOS_COMUNES = new Map([
  ['activo', 'Activo'],
  ['en mantenimiento', 'En mantenimiento'],
  ['inactivo', 'Inactivo'],
  ['baja', 'Baja'],
  ['extraviado', 'Extraviado'],
]);

const limpiarTexto = (valor) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto.length > 0 ? texto : null;
};

const mensajeErrorBDPeriferico = (error, fila) => {
  if (error.code === '23505') {
    const constraint = (error.constraint || '').toLowerCase();
    if (constraint === 'idx_equipo_tipo_periferico') {
      return `El equipo '${fila.equipo_id}' ya tiene asignado un periférico de tipo '${fila.tipo}'.`;
    }
    return `El código '${fila.codigo}' ya existe en el sistema.`;
  }
  if (error.code === '23503') {
    return `El equipo '${fila.equipo_id}' o la referencia asociada no existe.`;
  }
  if (error.code === '22001') {
    return 'Uno de los campos excede la longitud máxima permitida.';
  }
  return error.message || 'Error al insertar el periférico.';
};

const perifericosM = {
  obtenerTodos: async () => {
    const query = `
      SELECT 
        p.id, p.codigo, p.tipo, p.modelo_id, p.estado,
        p.equipo_id, p.area_id,
        mo.nombre AS modelo,
        ma.nombre AS marca,
        a.nombre AS area_nombre,
        COALESCE(a.nombre, a_eq.nombre) AS area_efectiva
      FROM perifericos p
      LEFT JOIN modelos mo ON p.modelo_id = mo.id
      LEFT JOIN marcas  ma ON mo.marca_id = ma.id
      LEFT JOIN areas   a  ON p.area_id   = a.id
      LEFT JOIN equipos eq ON p.equipo_id = eq.id_scomp
      LEFT JOIN areas   a_eq ON COALESCE(eq.ubi_id, eq.area_id) = a_eq.id
      ORDER BY p.codigo ASC
    `;
    const result = await pool.query(query);
    return result.rows;
  },

  obtenerPorEquipo: async (equipoId) => {
    const scompFormateado = formatearScomp(equipoId);
    const query = `
      SELECT 
        p.*,
        mo.nombre AS modelo,
        ma.nombre AS marca
      FROM perifericos p
      LEFT JOIN modelos mo ON p.modelo_id = mo.id
      LEFT JOIN marcas  ma ON mo.marca_id = ma.id
      WHERE p.equipo_id = $1
      ORDER BY p.tipo ASC
    `;
    const result = await pool.query(query, [scompFormateado]);
    return result.rows;
  },

  crear: async (datos) => {
    const { codigo, tipo, modelo_id, estado, equipo_id, area_id } = datos;
    const equipoIdFinal = equipo_id ? formatearScomp(equipo_id) : null;

    const query = `
      INSERT INTO perifericos (codigo, tipo, modelo_id, estado, equipo_id, area_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const values = [
      codigo.trim(),
      tipo.trim(),
      modelo_id || null,
      estado || 'Activo',
      equipoIdFinal,
      equipoIdFinal ? null : (area_id || null)
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  },

  actualizar: async (id, datos) => {
    const { codigo, tipo, modelo_id, estado, equipo_id, area_id } = datos;
    const equipoIdFinal = equipo_id ? formatearScomp(equipo_id) : null;

    const query = `
      UPDATE perifericos
      SET 
        codigo = $1,
        tipo = $2,
        modelo_id = $3,
        estado = $4,
        equipo_id = $5,
        area_id = $6
      WHERE id = $7
      RETURNING *
    `;
    const values = [
      codigo.trim(),
      tipo.trim(),
      modelo_id || null,
      estado,
      equipoIdFinal,
      equipoIdFinal ? null : (area_id || null),
      id
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  },

  eliminar: async (id) => {
    const query = 'DELETE FROM perifericos WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  },

  cambiarEstado: async (id, estado) => {
    const liberarEquipo = estado === 'Baja' || estado === 'Extraviado';
    const query = liberarEquipo
      ? 'UPDATE perifericos SET estado = $1, equipo_id = NULL WHERE id = $2 RETURNING *'
      : 'UPDATE perifericos SET estado = $1 WHERE id = $2 RETURNING *';
    const result = await pool.query(query, [estado, id]);
    return result.rows[0];
  },

  // ── Incidencias de Periféricos ──
  registrarIncidencia: async (datos) => {
    const { periferico_id, tipo, descripcion, usuario_id, acciones, estado } = datos;
    const estadoFinal = estado || 'Pendiente';
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const result = await client.query(
        `INSERT INTO incidencias_perifericos (
          periferico_id, tipo, descripcion, usuario_id, acciones, estado
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          periferico_id,
          tipo || null,
          descripcion,
          usuario_id || null,
          acciones || null,
          estadoFinal,
        ]
      );

      if (estadoFinal === 'Pendiente' || estadoFinal === 'En proceso') {
        await client.query(
          `UPDATE perifericos SET estado = 'En mantenimiento' WHERE id = $1`,
          [periferico_id]
        );
      } else if (estadoFinal === 'Resuelto') {
        await client.query(
          `UPDATE perifericos SET estado = 'Activo' WHERE id = $1`,
          [periferico_id]
        );
      }

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  actualizarIncidencia: async (id, datos) => {
    const { estado, acciones } = datos;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const actualRes = await client.query(
        'SELECT * FROM incidencias_perifericos WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (actualRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const actual = actualRes.rows[0];
      const estadoNuevo = estado || actual.estado;
      const accionesFinal = acciones !== undefined ? acciones : actual.acciones;
      const cierra = estadoNuevo === 'Resuelto' || estadoNuevo === 'Cancelado';

      const updRes = await client.query(
        `UPDATE incidencias_perifericos
         SET estado = $1,
             acciones = $2,
             fecha_salida = CASE WHEN $3 THEN COALESCE(fecha_salida, CURRENT_TIMESTAMP) ELSE fecha_salida END
         WHERE id = $4
         RETURNING *`,
        [estadoNuevo, accionesFinal, cierra, id]
      );

      if (estadoNuevo === 'Pendiente' || estadoNuevo === 'En proceso') {
        await client.query(
          `UPDATE perifericos SET estado = 'En mantenimiento' WHERE id = $1`,
          [actual.periferico_id]
        );
      } else if (estadoNuevo === 'Resuelto') {
        await client.query(
          `UPDATE perifericos SET estado = 'Activo' WHERE id = $1`,
          [actual.periferico_id]
        );
      }

      await client.query('COMMIT');
      return updRes.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  obtenerIncidenciasPorPeriferico: async (perifericoId) => {
    const query = `
      SELECT ip.*, u.nombre AS usuario_nombre, u.apellido_paterno AS usuario_apellido
      FROM incidencias_perifericos ip
      LEFT JOIN usuarios u ON ip.usuario_id = u.numero_control
      WHERE ip.periferico_id = $1
      ORDER BY ip.fecha_ingreso DESC
    `;
    const result = await pool.query(query, [perifericoId]);
    return result.rows;
  },

  importarMasivo: async (filas) => {
    const client = await pool.connect();
    const errores = [];
    let insertados = 0;

    const marcasCache = new Map();
    const modelosCache = new Map();
    const areasCache = new Map();
    const equiposExistentesCache = new Set();

    const resolverMarcaId = async (nombreMarca) => {
      const clave = nombreMarca.toLowerCase();
      if (marcasCache.has(clave)) return marcasCache.get(clave);

      const existente = await client.query(
        'SELECT id FROM marcas WHERE LOWER(TRIM(nombre)) = $1 LIMIT 1',
        [clave]
      );
      if (existente.rows.length > 0) {
        return existente.rows[0].id;
      }

      await client.query(
        'INSERT INTO marcas (nombre) VALUES ($1) ON CONFLICT (nombre) DO NOTHING',
        [nombreMarca]
      );

      const confirmada = await client.query(
        'SELECT id FROM marcas WHERE LOWER(TRIM(nombre)) = $1 LIMIT 1',
        [clave]
      );
      return confirmada.rows[0]?.id;
    };

    const resolverModeloId = async (marcaId, nombreModelo) => {
      const clave = `${marcaId}::${nombreModelo.toLowerCase()}`;
      if (modelosCache.has(clave)) return modelosCache.get(clave);

      const existente = await client.query(
        'SELECT id FROM modelos WHERE marca_id = $1 AND LOWER(TRIM(nombre)) = $2 LIMIT 1',
        [marcaId, nombreModelo.toLowerCase()]
      );
      if (existente.rows.length > 0) {
        return existente.rows[0].id;
      }

      await client.query(
        'INSERT INTO modelos (marca_id, nombre) VALUES ($1, $2) ON CONFLICT (marca_id, nombre) DO NOTHING',
        [marcaId, nombreModelo]
      );

      const confirmada = await client.query(
        'SELECT id FROM modelos WHERE marca_id = $1 AND LOWER(TRIM(nombre)) = $2 LIMIT 1',
        [marcaId, nombreModelo.toLowerCase()]
      );
      return confirmada.rows[0]?.id;
    };

    const resolverAreaId = async (nombreArea) => {
      if (!nombreArea) return null;
      const clave = nombreArea.toLowerCase();
      if (areasCache.has(clave)) return areasCache.get(clave);

      const existente = await client.query(
        'SELECT id FROM areas WHERE LOWER(TRIM(nombre)) = $1 LIMIT 1',
        [clave]
      );
      return existente.rows[0]?.id ?? null;
    };

    const verificarEquipoExiste = async (equipoId) => {
      if (equiposExistentesCache.has(equipoId)) return true;
      const res = await client.query('SELECT 1 FROM equipos WHERE id_scomp = $1 LIMIT 1', [equipoId]);
      if (res.rows.length > 0) {
        equiposExistentesCache.add(equipoId);
        return true;
      }
      return false;
    };

    try {
      await client.query('BEGIN');

      for (const filaRaw of filas) {
        const numFila = filaRaw.fila;
        const codigo = limpiarTexto(filaRaw.codigo);
        const tipoRaw = limpiarTexto(filaRaw.tipo);
        const marcaNombre = limpiarTexto(filaRaw.marca);
        const modeloNombre = limpiarTexto(filaRaw.modelo);
        const estadoRaw = limpiarTexto(filaRaw.estado);
        const equipoIdRaw = limpiarTexto(filaRaw.equipo_id);
        const areaNombre = limpiarTexto(filaRaw.area);

        if (!codigo) {
          errores.push({
            fila: numFila,
            codigo: '(vacío)',
            error: 'La columna codigo es obligatoria.',
          });
          continue;
        }

        if (!tipoRaw) {
          errores.push({
            fila: numFila,
            codigo,
            error: 'La columna tipo es obligatoria.',
          });
          continue;
        }

        if ((marcaNombre && !modeloNombre) || (!marcaNombre && modeloNombre)) {
          errores.push({
            fila: numFila,
            codigo,
            error: 'Si especificas marca o modelo, debes incluir ambos (o dejar ambos vacíos).',
          });
          continue;
        }

        let equipoIdFinal = null;
        if (equipoIdRaw) {
          const equipoNorm = equipoIdRaw.toUpperCase();
          if (!SCOMP_REGEX.test(equipoNorm)) {
            errores.push({
              fila: numFila,
              codigo,
              error: `El equipo_id '${equipoIdRaw}' no cumple con el formato SCOMP-XXXX.`,
            });
            continue;
          }
          equipoIdFinal = equipoNorm;
        }

        const tipoFinal = TIPOS_ESTANDAR.get(tipoRaw.toLowerCase()) || tipoRaw;
        const estadoFinal = estadoRaw
          ? (ESTADOS_COMUNES.get(estadoRaw.toLowerCase()) || estadoRaw)
          : 'Activo';

        await client.query('SAVEPOINT sp_import_row');
        try {
          let marcaId = null;
          let modeloId = null;
          if (marcaNombre && modeloNombre) {
            marcaId = await resolverMarcaId(marcaNombre);
            modeloId = await resolverModeloId(marcaId, modeloNombre);
          }

          if (equipoIdFinal) {
            const existeEquipo = await verificarEquipoExiste(equipoIdFinal);
            if (!existeEquipo) {
              await client.query('ROLLBACK TO SAVEPOINT sp_import_row');
              await client.query('RELEASE SAVEPOINT sp_import_row');
              errores.push({
                fila: numFila,
                codigo,
                error: `El equipo '${equipoIdFinal}' no existe en el inventario.`,
              });
              continue;
            }
          }

          const areaId = await resolverAreaId(areaNombre);

          await client.query(
            `INSERT INTO perifericos (codigo, tipo, modelo_id, estado, equipo_id, area_id)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [codigo, tipoFinal, modeloId, estadoFinal, equipoIdFinal, areaId]
          );

          await client.query('RELEASE SAVEPOINT sp_import_row');

          if (marcaNombre && modeloNombre) {
            marcasCache.set(marcaNombre.toLowerCase(), marcaId);
            modelosCache.set(`${marcaId}::${modeloNombre.toLowerCase()}`, modeloId);
          }
          if (areaNombre) {
            areasCache.set(areaNombre.toLowerCase(), areaId);
          }

          insertados += 1;
        } catch (rowError) {
          await client.query('ROLLBACK TO SAVEPOINT sp_import_row');
          await client.query('RELEASE SAVEPOINT sp_import_row');
          errores.push({
            fila: numFila,
            codigo,
            error: mensajeErrorBDPeriferico(rowError, {
              codigo,
              tipo: tipoFinal,
              equipo_id: equipoIdFinal,
            }),
          });
        }
      }

      await client.query('COMMIT');
      return {
        totalFilas: filas.length,
        insertados,
        erroresCount: errores.length,
        errores,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
};

module.exports = {
  ...perifericosM,
  ESTADOS_PERIFERICO,
  ESTADOS_INCIDENCIA,
};