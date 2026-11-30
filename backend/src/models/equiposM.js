const pool = require('../config/db');

const SCOMP_REGEX = /^SCOMP-[0-9]{4}$/;
const ESTADOS_VALIDOS = ['Activo', 'En mantenimiento', 'Inactivo', 'Baja', 'Extraviado', 'En Evento'];
const ESTADOS_MAP = new Map(ESTADOS_VALIDOS.map((e) => [e.toLowerCase(), e]));
const PERIFERICOS_BASICOS = ['Monitor', 'Teclado', 'Mouse'];

const calcularPerifericosFaltantes = (perifericos = []) => {
  const tiposAsignados = new Set(
    (Array.isArray(perifericos) ? perifericos : [])
      .map((p) => String(p?.tipo || '').trim().toLowerCase())
      .filter(Boolean)
  );
  return PERIFERICOS_BASICOS.filter((tipo) => !tiposAsignados.has(tipo.toLowerCase()));
};

const limpiarTexto = (valor) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto.length > 0 ? texto : null;
};

const mensajeErrorBD = (error, fila) => {
  if (error.code === '23505') {
    const constraint = (error.constraint || '').toLowerCase();
    const detail = (error.detail || '').toLowerCase();
    if (constraint.includes('pkey') || detail.includes('id_scomp')) {
      return `El id_scomp '${fila.id_scomp}' ya existe en el inventario.`;
    }
    if (constraint.includes('no_inventario') || detail.includes('no_inventario')) {
      return `El no_inventario '${fila.no_inventario}' ya está registrado en otro equipo.`;
    }
    if (constraint.includes('no_serie') || detail.includes('no_serie')) {
      return `El no_serie '${fila.no_serie}' ya está registrado en otro equipo.`;
    }
    if (constraint.includes('no_sep') || detail.includes('no_sep')) {
      return `El no_sep '${fila.no_sep}' ya está registrado en otro equipo.`;
    }
    return 'Uno de los identificadores únicos ya está registrado en otro equipo.';
  }
  if (error.code === '23514') {
    return 'Los datos no cumplen con las restricciones válidas del equipo (formato SCOMP o estado).';
  }
  if (error.code === '22001') {
    return 'Uno de los campos excede la longitud máxima permitida.';
  }
  return error.message || 'Error al insertar el equipo.';
};
 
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
      ) AS mantenimiento_abierto,
      EXISTS (
        SELECT 1 FROM evento_equipos ee
        WHERE ee.equipo_id = e.id_scomp AND ee.devuelto = FALSE
      ) AS evento_activo,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', p.id,
              'codigo', p.codigo,
              'tipo', p.tipo,
              'estado', p.estado,
              'marca', pma.nombre,
              'modelo', pm.nombre
            ) ORDER BY p.tipo ASC
          )
          FROM perifericos p
          LEFT JOIN modelos pm ON p.modelo_id = pm.id
          LEFT JOIN marcas pma ON pm.marca_id = pma.id
          WHERE p.equipo_id = e.id_scomp
        ),
        '[]'::json
      ) AS perifericos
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
  return result.rows.map((row) => ({
    ...row,
    perifericos: Array.isArray(row.perifericos) ? row.perifericos : [],
    perifericos_faltantes: calcularPerifericosFaltantes(row.perifericos),
  }));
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
        COALESCE(a_ubicacion.nombre, e.ubicacion_externa) AS area_actual,
        EXISTS (
          SELECT 1 FROM movimientos mv
          WHERE mv.equipo_id = e.id_scomp AND mv.devuelto = FALSE
        ) AS movimiento_activo,
        EXISTS (
          SELECT 1 FROM evento_equipos ee
          WHERE ee.equipo_id = e.id_scomp AND ee.devuelto = FALSE
        ) AS evento_activo,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', p.id,
                'codigo', p.codigo,
                'tipo', p.tipo,
                'estado', p.estado,
                'marca', pma.nombre,
                'modelo', pm.nombre
              ) ORDER BY p.tipo ASC
            )
            FROM perifericos p
            LEFT JOIN modelos pm ON p.modelo_id = pm.id
            LEFT JOIN marcas pma ON pm.marca_id = pma.id
            WHERE p.equipo_id = e.id_scomp
          ),
          '[]'::json
        ) AS perifericos
      FROM equipos e
      INNER JOIN modelos m ON e.modelo_id = m.id
      INNER JOIN marcas ma ON m.marca_id = ma.id
      LEFT JOIN areas a_pertenece ON e.area_id = a_pertenece.id
      LEFT JOIN areas a_ubicacion ON e.ubi_id = a_ubicacion.id
      WHERE e.id_scomp = $1
    `;
    const result = await pool.query(query, [scompClave]);
    const equipo = result.rows[0];
    if (!equipo) return null;
    return {
      ...equipo,
      perifericos: Array.isArray(equipo.perifericos) ? equipo.perifericos : [],
      perifericos_faltantes: calcularPerifericosFaltantes(equipo.perifericos),
    };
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
  },

  importarMasivo: async (filas) => {
    const client = await pool.connect();
    const errores = [];
    let insertados = 0;

    // Caches locales de la transacción (solo se actualizan tras confirmar la fila)
    const marcasCache = new Map();
    const modelosCache = new Map();
    const areasCache = new Map();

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

    try {
      await client.query('BEGIN');

      for (const filaRaw of filas) {
        const numFila = filaRaw.fila;
        const idScomp = limpiarTexto(filaRaw.id_scomp)?.toUpperCase() || null;
        const marcaNombre = limpiarTexto(filaRaw.marca);
        const modeloNombre = limpiarTexto(filaRaw.modelo);
        const noInventario = limpiarTexto(filaRaw.no_inventario);
        const noSerie = limpiarTexto(filaRaw.no_serie);
        const noSep = limpiarTexto(filaRaw.no_sep);
        const areaNombre = limpiarTexto(filaRaw.area);
        const estadoTexto = limpiarTexto(filaRaw.estado);

        if (!idScomp || !SCOMP_REGEX.test(idScomp)) {
          errores.push({
            fila: numFila,
            id_scomp: idScomp || '(vacío)',
            error: 'Formato inválido de id_scomp. Debe cumplir con SCOMP-XXXX (4 dígitos).',
          });
          continue;
        }

        if (!marcaNombre) {
          errores.push({
            fila: numFila,
            id_scomp: idScomp,
            error: 'La columna marca es obligatoria.',
          });
          continue;
        }

        if (!modeloNombre) {
          errores.push({
            fila: numFila,
            id_scomp: idScomp,
            error: 'La columna modelo es obligatoria.',
          });
          continue;
        }

        let estadoFinal = 'Activo';
        if (estadoTexto) {
          const estadoCanonico = ESTADOS_MAP.get(estadoTexto.toLowerCase());
          if (!estadoCanonico) {
            errores.push({
              fila: numFila,
              id_scomp: idScomp,
              error: `Estado inválido '${estadoTexto}'. Valores permitidos: ${ESTADOS_VALIDOS.join(', ')}.`,
            });
            continue;
          }
          estadoFinal = estadoCanonico;
        }

        await client.query('SAVEPOINT sp_import_row');
        try {
          const marcaId = await resolverMarcaId(marcaNombre);
          const modeloId = await resolverModeloId(marcaId, modeloNombre);
          const areaId = await resolverAreaId(areaNombre);

          await client.query(
            `INSERT INTO equipos
              (id_scomp, no_inventario, no_serie, no_sep, modelo_id, estado, area_id, ubi_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [idScomp, noInventario, noSerie, noSep, modeloId, estadoFinal, areaId, areaId]
          );

          await client.query('RELEASE SAVEPOINT sp_import_row');

          marcasCache.set(marcaNombre.toLowerCase(), marcaId);
          modelosCache.set(`${marcaId}::${modeloNombre.toLowerCase()}`, modeloId);
          if (areaNombre) {
            areasCache.set(areaNombre.toLowerCase(), areaId);
          }

          insertados += 1;
        } catch (rowError) {
          await client.query('ROLLBACK TO SAVEPOINT sp_import_row');
          await client.query('RELEASE SAVEPOINT sp_import_row');
          errores.push({
            fila: numFila,
            id_scomp: idScomp,
            error: mensajeErrorBD(rowError, {
              id_scomp: idScomp,
              no_inventario: noInventario,
              no_serie: noSerie,
              no_sep: noSep,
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
 
module.exports = EquiposM