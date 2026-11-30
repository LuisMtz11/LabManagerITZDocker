const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const pool = require('./db.js');
const config = require('./config.js');

const inicializarBaseDeDatos = async () => {


  const tempPool = new Pool({
    user: config.db.user,
    password: config.db.password,
    host: config.db.host,
    port: config.db.port,
    database: 'postgres',
  });

  const tempClient = await tempPool.connect();

  try {
    const dbName = config.db.name;

    const res = await tempClient.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]);

    if (res.rowCount === 0) {
      console.log(`DB "${dbName}" no existe. Creándola...`);
      await tempClient.query(`CREATE DATABASE "${dbName}"`);
      console.log("DB creada :) ");
    } else {
      console.log(`"${dbName}" ya existe.`);
    }
  } catch (error) {
    console.error("Error al crear la base de datos:", error);
    return;
  } finally {
    tempClient.release();
    await tempPool.end();
  }
console.log("Iniciando creación de tablas...");
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // ── Catálogos base (sin dependencias externas) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS carreras (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100) UNIQUE NOT NULL,
        clave VARCHAR(10) UNIQUE
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS edificios (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(50) UNIQUE NOT NULL
      );
    `);

    // ── Nuevo Catálogo: Marcas ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS marcas (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100) UNIQUE NOT NULL
      );
    `);

    // ── Nuevo Catálogo: Modelos (Depende de marcas) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS modelos (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        marca_id INTEGER NOT NULL REFERENCES marcas(id) ON DELETE CASCADE,
        CONSTRAINT uq_marca_modelo UNIQUE (marca_id, nombre)
      );
    `);

    // ── Áreas (depende de edificios) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS areas (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(50) UNIQUE NOT NULL,
        edificio_id INTEGER NOT NULL REFERENCES edificios(id) ON DELETE RESTRICT
      );
    `);

    // ── Usuarios (depende de carreras) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        numero_control VARCHAR(9) PRIMARY KEY,
        password VARCHAR(255) NOT NULL,
        nombre VARCHAR(50) NOT NULL,
        apellido_paterno VARCHAR(50) NOT NULL,
        apellido_materno VARCHAR(50),
        carrera_id INTEGER REFERENCES carreras(id) ON DELETE SET NULL,
        rol VARCHAR(20) NOT NULL DEFAULT 'servicio' CHECK (rol IN ('admin', 'servicio', 'auxiliar')),
        requiere_cambio_password BOOLEAN DEFAULT TRUE,

        CONSTRAINT chk_numero_control_formato CHECK (
          numero_control ~ '^[A-Za-z]?[0-9]{8}$'
        ),
        CONSTRAINT chk_carrera_solo_servicio CHECK (
          (rol = 'servicio' AND carrera_id IS NOT NULL) OR
          (rol <> 'servicio' AND carrera_id IS NULL)
        )
      );
    `);

    // ── Equipos (depende de modelos y areas) ──
// ── Equipos (depende de modelos y areas) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS equipos (
        id_scomp VARCHAR(50) PRIMARY KEY,
        no_inventario VARCHAR(50) UNIQUE,
        no_serie VARCHAR(100) UNIQUE,
        no_sep VARCHAR(50) UNIQUE,
        modelo_id INTEGER NOT NULL REFERENCES modelos(id) ON DELETE RESTRICT,
        estado VARCHAR(50) NOT NULL DEFAULT 'Activo'
          CHECK (estado IN ('Activo', 'En mantenimiento', 'Inactivo', 'Baja', 'Extraviado', 'En Evento')),
        fecha_registro DATE DEFAULT CURRENT_DATE,
        area_id INTEGER REFERENCES areas(id) ON DELETE SET NULL,
        ubi_id INTEGER REFERENCES areas(id) ON DELETE SET NULL,
        ubicacion_externa VARCHAR(50),

        CONSTRAINT chk_id_scomp_formato CHECK (id_scomp ~ '^SCOMP-[0-9]{4}$')
      );
    `);

    // ── Periféricos (depende de equipos y areas) ──
    await client.query(`
    CREATE TABLE IF NOT EXISTS perifericos (
      id SERIAL PRIMARY KEY,
      codigo VARCHAR(50) UNIQUE NOT NULL,
      tipo VARCHAR(50) NOT NULL,
      modelo_id INTEGER REFERENCES modelos(id) ON DELETE RESTRICT,
      estado VARCHAR(50) NOT NULL DEFAULT 'Activo',
      equipo_id VARCHAR(50) REFERENCES equipos(id_scomp) ON DELETE SET NULL ON UPDATE CASCADE,
      area_id INTEGER REFERENCES areas(id) ON DELETE SET NULL
    );
    `);

    // Índice único condicionado: Un equipo solo puede tener MÁXIMO UN periférico de cada tipo
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_equipo_tipo_periferico 
      ON perifericos (equipo_id, tipo) 
      WHERE equipo_id IS NOT NULL;
    `);

    // ── Incidencias de Periféricos (depende de perifericos y usuarios) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS incidencias_perifericos (
        id SERIAL PRIMARY KEY,
        periferico_id INTEGER NOT NULL REFERENCES perifericos(id) ON DELETE CASCADE,
        tipo VARCHAR(30),
        descripcion TEXT NOT NULL,
        fecha_ingreso TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        fecha_salida TIMESTAMP,
        usuario_id VARCHAR(9) REFERENCES usuarios(numero_control) ON DELETE SET NULL,
        acciones TEXT,
        estado VARCHAR(50) NOT NULL DEFAULT 'Pendiente'
          CHECK (estado IN ('Pendiente', 'En proceso', 'Resuelto', 'Cancelado'))
      );
    `);

    // ── Mantenimiento (depende de equipos, usuarios) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS mantenimiento (
        id SERIAL PRIMARY KEY,
        equipo_id VARCHAR(50) REFERENCES equipos(id_scomp) ON DELETE CASCADE ON UPDATE CASCADE,
        tipo VARCHAR(30),
        descripcion TEXT NOT NULL,
        fecha_ingreso TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        fecha_salida TIMESTAMP,
        usuario_id VARCHAR(9) REFERENCES usuarios(numero_control) ON DELETE SET NULL,
        acciones TEXT,
        estado VARCHAR(50) NOT NULL DEFAULT 'Pendiente'
          CHECK (estado IN ('Pendiente', 'En proceso', 'Resuelto', 'Cancelado', 'Baja'))
      );
    `);
    // INDICE PARA EVITAR DUPLICADOS AL MISMO TIEMPO
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_mantenimiento_abierto_por_equipo
      ON mantenimiento (equipo_id)
      WHERE estado IN ('Pendiente', 'En proceso');
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS mantenimiento_seguimiento (
        id SERIAL PRIMARY KEY,
        mantenimiento_id INTEGER NOT NULL REFERENCES mantenimiento(id) ON DELETE CASCADE,
        estado_anterior VARCHAR(20),
        estado_nuevo VARCHAR(20) NOT NULL,
        nota TEXT,
        usuario_id VARCHAR(20),
        fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_seguimiento_mantenimiento
      ON mantenimiento_seguimiento (mantenimiento_id);
    `);

    // ── Programa de mantenimiento (depende de areas, usuarios) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS programa_mantenimiento (
        id SERIAL PRIMARY KEY,
        servicio TEXT NOT NULL,
        tipo VARCHAR(30) NOT NULL DEFAULT 'Preventivo',
        area_id INTEGER REFERENCES areas(id) ON DELETE CASCADE,
        semestre VARCHAR(20) CHECK (semestre IN ('ENERO-JUNIO', 'AGOSTO-DICIEMBRE')),
        anio INTEGER,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NOT NULL,
        estado VARCHAR(20) NOT NULL DEFAULT 'Pendiente',
        creado_por VARCHAR(9) REFERENCES usuarios(numero_control) ON DELETE SET NULL,
        fecha_creacion TIMESTAMP DEFAULT NOW(),

        CONSTRAINT chk_fechas_programa CHECK (fecha_fin >= fecha_inicio)
      );
    `);

 
    // ── Solicitudes de eventos (depende de usuarios) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS solicitudes_eventos (
        id SERIAL PRIMARY KEY,
        nombre_evento VARCHAR(100) NOT NULL,
        descripcion_lugar TEXT,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NOT NULL,
        cantidad INTEGER NOT NULL CHECK (cantidad > 0),
        estado VARCHAR(30) NOT NULL DEFAULT 'Pendiente',
        usuario_id VARCHAR(9) REFERENCES usuarios(numero_control) ON DELETE SET NULL,

        CONSTRAINT chk_fechas_evento CHECK (fecha_fin >= fecha_inicio)
      );
    `);
   // ── Movimientos (depende de equipos, areas, usuarios) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS movimientos (
        id SERIAL PRIMARY KEY,
        equipo_id VARCHAR(50) REFERENCES equipos(id_scomp) ON DELETE CASCADE ON UPDATE CASCADE,
        origen_id INTEGER REFERENCES areas(id) ON DELETE SET NULL,
        origen_externo VARCHAR(100),
        destino_id INTEGER REFERENCES areas(id) ON DELETE SET NULL,
        destino_edificio VARCHAR(100),
        destino_salon VARCHAR(50),
        responsable_id VARCHAR(9) REFERENCES usuarios(numero_control) ON DELETE SET NULL,
        fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        fecha_movimiento DATE DEFAULT CURRENT_DATE,
        fecha_retorno_programada DATE,
        fecha_retorno_real TIMESTAMP,
        solicitante VARCHAR(150),
        motivo TEXT,
        devuelto BOOLEAN NOT NULL DEFAULT FALSE,
        confirmado_devolucion_por VARCHAR(9) REFERENCES usuarios(numero_control) ON DELETE SET NULL,
        evento_id INTEGER REFERENCES solicitudes_eventos(id) ON DELETE SET NULL,
        CONSTRAINT chk_destino_valido CHECK (
          (destino_id IS NOT NULL AND destino_edificio IS NULL AND destino_salon IS NULL)
          OR
          (destino_id IS NULL AND destino_edificio IS NOT NULL)
        )
      );
    `);

    // ── Evento-equipos: tabla de unión ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS evento_equipos (
        evento_id INTEGER REFERENCES solicitudes_eventos(id) ON DELETE CASCADE,
        equipo_id VARCHAR(50) REFERENCES equipos(id_scomp) ON DELETE CASCADE ON UPDATE CASCADE,
        origen_id INTEGER REFERENCES areas(id) ON DELETE SET NULL,
        destino_area INTEGER REFERENCES areas(id) ON DELETE SET NULL,
        destino_externo VARCHAR(150),
        destino_especifico VARCHAR(50),
        devuelto BOOLEAN NOT NULL DEFAULT FALSE,
        PRIMARY KEY (evento_id, equipo_id)
      );
    `);

    // ══════════════════════════════════════════════════
    // Datos iniciales
    // ══════════════════════════════════════════════════

    // ── Edificios ──
    const edificios = ['Edificio 1', 'CAU', 'Edificio 4'];
    const edificioIds = {};
    for (const nombre of edificios) {
      const res = await client.query(`
        INSERT INTO edificios (nombre)
        VALUES ($1)
        ON CONFLICT (nombre) DO UPDATE SET nombre = EXCLUDED.nombre
        RETURNING id;
      `, [nombre]);
      edificioIds[nombre] = res.rows[0].id;
    }

    // ── Áreas ──
    const areas = [
      { nombre: 'LC1', edificio: 'Edificio 1' },
      { nombre: 'LC2', edificio: 'Edificio 1' },
      { nombre: 'LC3', edificio: 'Edificio 1' },
      { nombre: 'LC4', edificio: 'Edificio 1' },
      { nombre: 'LC5', edificio: 'Edificio 1' },
      { nombre: 'LC6', edificio: 'Edificio 1' },
      { nombre: 'LC7', edificio: 'Edificio 1' },
      { nombre: 'CAUU', edificio: 'CAU' },
      { nombre: 'LCI', edificio: 'Edificio 1' },
      { nombre: '4-4', edificio: 'Edificio 4' },
      { nombre: 'Estudiantes', edificio: 'Edificio 1' },
      { nombre: 'Jefatura', edificio: 'Edificio 1' }
    ];

    for (const area of areas) {
      await client.query(`
        INSERT INTO areas (nombre, edificio_id)
        VALUES ($1, $2)
        ON CONFLICT (nombre)
        DO UPDATE SET edificio_id = EXCLUDED.edificio_id;
      `, [area.nombre, edificioIds[area.edificio]]);
    }

    // ── Carreras ──
    const carreras = [
      { nombre: 'Ingeniería en Sistemas Computacionales', clave: 'ISC' },
      { nombre: 'Ingeniería Civil', clave: 'ICI' },
      { nombre: 'Ingeniería Electromecánica', clave: 'IEM' },
      { nombre: 'Ingeniería Química', clave: 'IQU' },
      { nombre: 'Ingeniería Bioquímica', clave: 'IBQ' },
      { nombre: 'Ingeniería en Gestión Empresarial', clave: 'IGE' },
      { nombre: 'Ingeniería en Administración', clave: 'IAD' },
      { nombre: 'Ingeniería Industrial', clave: 'IIN' },
      { nombre: 'Licenciatura en Turismo', clave: 'LTU' },
    ];

    for (const carrera of carreras) {
      await client.query(`
        INSERT INTO carreras (nombre, clave)
        VALUES ($1, $2)
        ON CONFLICT (nombre) DO UPDATE SET clave = EXCLUDED.clave;
      `, [carrera.nombre, carrera.clave]);
    }



    // ── Usuario admin ──
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash('admin', saltRounds);

    await client.query(`
      INSERT INTO usuarios (numero_control, password, nombre, apellido_paterno, apellido_materno, rol, requiere_cambio_password)
      VALUES ($1, $2, $3, $4, $5, 'admin', TRUE)
      ON CONFLICT (numero_control) DO NOTHING;
    `, ['00000001', hashedPassword, 'Administrador', 'Sistema', null]);

    await client.query('COMMIT');
    console.log("Base de datos inicializada correctamente con el nuevo esquema.");

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error inicializando la base de datos:", error);
  } finally {
    client.release();
  }
};

module.exports = inicializarBaseDeDatos;