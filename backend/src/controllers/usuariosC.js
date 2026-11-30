const usuariosM = require('../models/usuariosM');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/config');
const { registrarFallo, resetIntentos } = require('../middlewares/loginLimiter');

const login = async (req, res) => {
  try {
    const { numero_control, password } = req.body;

    if (!numero_control || !password) {
      return res.status(400).json({ error: 'Faltan credenciales' });
    }

    const usuario = await usuariosM.obtenerPorNumeroControlParaLogin(numero_control);
    if (!usuario) {
      const restantes = registrarFallo(req);
      if (restantes === 0) {
        return res.status(429).json({
          error: "Has superado el número de intentos permitidos. Acceso bloqueado por 5 minutos.",
          bloqueado: true,
        });
      }
      return res.status(401).json({ error: 'Credenciales incorrectas', restantes });
    }

    const passwordValida = await bcrypt.compare(password, usuario.password);
    if (!passwordValida) {
      const restantes = registrarFallo(req);
      if (restantes === 0) {
        return res.status(429).json({
          error: "Has superado el número de intentos permitidos. Acceso bloqueado por 5 minutos.",
          bloqueado: true,
        });
      }
      return res.status(401).json({ error: 'Credenciales incorrectas', restantes });
    }

    const payload = {
      numero_control: usuario.numero_control,
      nombre: usuario.nombre,
      apellido_paterno: usuario.apellido_paterno,
      apellido_materno: usuario.apellido_materno,
      rol: usuario.rol,
      requiere_cambio_password: !!usuario.requiere_cambio_password
    };

    const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '8h' });

    resetIntentos(req);

    res.json({
      message: 'Login exitoso',
      token: token,
      usuario: {
        numero_control: usuario.numero_control,
        nombre: usuario.nombre,
        apellido_paterno: usuario.apellido_paterno,
        apellido_materno: usuario.apellido_materno,
        rol: usuario.rol,
        requiere_cambio_password: !!usuario.requiere_cambio_password,
      }
    });
  } catch (error) {
    console.error("Error en login:", error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

const obtenerUsuarioActual = async (req, res) => {
  try {
    const usuario = await usuariosM.obtenerPorNumeroControl(
      req.user.numero_control
    );
    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado'
      });
    }
    res.json({
      usuario: {
        ...usuario,
        requiere_cambio_password: !!req.user.requiere_cambio_password
      }
    });
  } catch (error) {
    console.error('Error al obtener usuario actual:', error);

    res.status(500).json({
      error: 'Error al obtener los datos del usuario'
    });
  }
};

const verificarAdmin = (req, res) => {
  if (req.user.rol !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado. Operación exclusiva para administradores.' });
  }
  return true;
};

const obtenerUsuarios = async (req, res) => {
  try {
    if (verificarAdmin(req, res) !== true) return;
    const filtros = req.query;
    const usuarios = await usuariosM.obtenerTodos(filtros);
    res.json(usuarios);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
};

const obtenerUsuarioPorNumeroControl = async (req, res) => {
  try {
    if (verificarAdmin(req, res) !== true) return;

    const usuario = await usuariosM.obtenerPorNumeroControl(req.params.numero_control);
    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json(usuario);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el usuario' });
  }
};

const crearUsuario = async (req, res) => {
  try {
    if (verificarAdmin(req, res) !== true) return;

    const { numero_control, password, nombre, apellido_paterno, apellido_materno, carrera_id, rol } = req.body;

    if (!numero_control || !password || !nombre || !apellido_paterno) {
      return res.status(400).json({ error: 'Número de control, contraseña, nombre y apellido paterno son obligatorios' });
    }

    if (!/^[A-Za-z]?[0-9]{8}$/.test(numero_control)) {
      return res.status(400).json({ error: 'El número de control debe tener 8 dígitos, o una letra seguida de 8 dígitos' });
    }

    const rolFinal = rol || 'servicio';
    if (rolFinal === 'servicio' && !carrera_id) {
      return res.status(400).json({ error: 'La carrera es obligatoria para usuarios de servicio' });
    }
    if (rolFinal !== 'servicio' && carrera_id) {
      return res.status(400).json({ error: 'La carrera solo aplica para usuarios de servicio' });
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const nuevoUsuario = await usuariosM.crear({
      numero_control,
      password: hashedPassword,
      nombre,
      apellido_paterno,
      apellido_materno,
      carrera_id: rolFinal === 'servicio' ? carrera_id : null,
      rol: rolFinal
    });

    res.status(201).json(nuevoUsuario);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'El número de control ya está registrado' });
    }
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Datos inválidos: revisa el formato del número de control o la carrera' });
    }
    res.status(500).json({ error: 'Error al crear usuario' });
  }
};

const actualizarUsuario = async (req, res) => {
  try {
    if (verificarAdmin(req, res) !== true) return;

    const numeroControlOriginal = req.params.numero_control;
    const camposAActualizar = { ...req.body };
    const esUsuarioActual = req.user.numero_control === numeroControlOriginal;

    if (esUsuarioActual && camposAActualizar.rol && camposAActualizar.rol !== req.user.rol) {
      return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });
    }

    if (camposAActualizar.password) {
      const saltRounds = 10;
      camposAActualizar.password = await bcrypt.hash(camposAActualizar.password, saltRounds);
      camposAActualizar.requiere_cambio_password = true;
    }

    const usuarioActualizado = await usuariosM.actualizar(numeroControlOriginal, camposAActualizar);

    if (!usuarioActualizado) {
      return res.status(400).json({ error: 'Datos inválidos o usuario no encontrado' });
    }

    const respuesta = { ...usuarioActualizado };

    // Si te editaste a ti mismo y cambiaste tu numero_control, el token viejo ya no sirve
    if (esUsuarioActual && usuarioActualizado.numero_control !== numeroControlOriginal) {
      const nuevoPayload = {
        numero_control: usuarioActualizado.numero_control,
        nombre: usuarioActualizado.nombre,
        apellido_paterno: usuarioActualizado.apellido_paterno,
        apellido_materno: usuarioActualizado.apellido_materno,
        rol: usuarioActualizado.rol,
        requiere_cambio_password: req.user.requiere_cambio_password
      };
      respuesta.nuevoToken = jwt.sign(nuevoPayload, config.jwtSecret, { expiresIn: '8h' });
    }

    res.json(respuesta);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'El número de control ya está registrado' });
    }
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Datos inválidos: revisa el formato del número de control o la carrera' });
    }
    res.status(500).json({ error: 'Error al actualizar el usuario' });
  }
};

const eliminarUsuario = async (req, res) => {
  try {
    if (verificarAdmin(req, res) !== true) return;

    const numeroControlAEliminar = req.params.numero_control;

    if (req.user.numero_control === numeroControlAEliminar) {
      return res.status(400).json({ error: 'Operación no permitida: No puedes eliminar tu propia cuenta' });
    }

    const usuarioEliminado = await usuariosM.eliminar(numeroControlAEliminar);
    if (!usuarioEliminado) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json({ message: 'Usuario eliminado correctamente', usuario: usuarioEliminado });
  } catch (error) {
    console.error(error);
    if (error.code === '23503') {
      return res.status(400).json({ error: 'No se puede eliminar. El usuario tiene registros vinculados (ej. mantenimientos o movimientos).' });
    }
    res.status(500).json({ error: 'Error al eliminar el usuario' });
  }
};

const cambiarPassword = async (req, res) => {
  try {
    const { newPassword, confirmPassword, nombre, apellido_paterno, apellido_materno } = req.body;

    if (!newPassword || !confirmPassword) {
      return res.status(400).json({ error: 'Nueva contraseña y confirmación son obligatorias' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Las contraseñas no coinciden' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    const esAdmin = req.user.rol === 'admin';
    if (esAdmin && (!nombre || !apellido_paterno)) {
      return res.status(400).json({ error: 'Nombre y apellido paterno son obligatorios' });
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    const camposActualizar = {
      password: hashedPassword,
      requiere_cambio_password: false,
    };

    if (esAdmin) {
      camposActualizar.nombre = nombre;
      camposActualizar.apellido_paterno = apellido_paterno;
      camposActualizar.apellido_materno = apellido_materno || null;
    }

    await usuariosM.actualizar(req.user.numero_control, camposActualizar);

    const nuevoPayload = {
      numero_control: req.user.numero_control,
      nombre: esAdmin ? nombre : req.user.nombre,
      apellido_paterno: esAdmin ? apellido_paterno : req.user.apellido_paterno,
      apellido_materno: esAdmin ? (apellido_materno || null) : req.user.apellido_materno,
      rol: req.user.rol,
      requiere_cambio_password: false
    };
    const nuevoToken = jwt.sign(nuevoPayload, config.jwtSecret, { expiresIn: '8h' });

    res.json({
      message: 'Contraseña actualizada correctamente',
      token: nuevoToken
    });
  } catch (error) {
    console.error('Error al cambiar contraseña:', error);
    res.status(500).json({ error: 'Error al cambiar la contraseña' });
  }
};

module.exports = {
  login,
  obtenerUsuarioActual,
  obtenerUsuarios,
  obtenerUsuarioPorNumeroControl,
  crearUsuario,
  actualizarUsuario,
  eliminarUsuario,
  cambiarPassword,
};