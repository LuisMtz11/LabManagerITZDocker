const pool = require('../config/db');

const UsuariosM = {
  obtenerTodos: async (filtros = {}) => {
    let query = `
      SELECT numero_control, nombre, apellido_paterno, apellido_materno, rol, carrera_id
      FROM usuarios
    `;
    const values = [];
    const condiciones = [];
    let contador = 1;

    const columnasValidas = ['nombre', 'rol'];

    for (const [key, value] of Object.entries(filtros)) {
      if (columnasValidas.includes(key) && value !== undefined && value !== '') {

        if (key === 'nombre') {
          condiciones.push(`${key} ILIKE $${contador}`);
          values.push(`%${value}%`);
        } else {
          condiciones.push(`${key} = $${contador}`);
          values.push(value);
        }
        contador++;
      }
    }

    if (condiciones.length > 0) {
      query += ' WHERE ' + condiciones.join(' AND ');
    }

    query += ' ORDER BY numero_control ASC';
    const result = await pool.query(query, values);
    return result.rows;
  },

  obtenerPorNumeroControl: async (numero_control) => {
    const result = await pool.query(
      'SELECT numero_control, nombre, apellido_paterno, apellido_materno, rol, carrera_id FROM usuarios WHERE numero_control = $1',
      [numero_control]
    );
    return result.rows[0];
  },

  obtenerPorNumeroControlParaLogin: async (numero_control) => {
    const result = await pool.query('SELECT * FROM usuarios WHERE numero_control = $1', [numero_control]);
    return result.rows[0];
  },

  crear: async (usuario) => {
    const { numero_control, password, nombre, apellido_paterno, apellido_materno, carrera_id, rol } = usuario;
    const result = await pool.query(
      `INSERT INTO usuarios (numero_control, password, nombre, apellido_paterno, apellido_materno, carrera_id, rol, requiere_cambio_password)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
       RETURNING numero_control, nombre, apellido_paterno, apellido_materno, rol, requiere_cambio_password`,
      [numero_control, password, nombre, apellido_paterno, apellido_materno ?? null, carrera_id ?? null, rol]
    );
    return result.rows[0];
  },

  actualizar: async (numero_control, campos) => {
    const setClause = [];
    const values = [];
    let contador = 1;

    const camposPermitidos = [
      'numero_control','password', 'rol', 'requiere_cambio_password',
      'nombre', 'apellido_paterno', 'apellido_materno', 'carrera_id'
    ];

    for (const [key, value] of Object.entries(campos)) {
      if (camposPermitidos.includes(key) && value !== undefined) {
        setClause.push(`${key} = $${contador}`);
        values.push(value);
        contador++;
      }
    }

    if (setClause.length === 0) return null;

    values.push(numero_control);
    const query = `UPDATE usuarios SET ${setClause.join(', ')} WHERE numero_control = $${contador} RETURNING numero_control, nombre, apellido_paterno, apellido_materno, rol`;

    const result = await pool.query(query, values);
    return result.rows[0];
  },

  eliminar: async (numero_control) => {
    const result = await pool.query(
      'DELETE FROM usuarios WHERE numero_control = $1 RETURNING numero_control, nombre',
      [numero_control]
    );
    return result.rows[0];
  }
};

module.exports = UsuariosM;