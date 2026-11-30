const jwt = require('jsonwebtoken');
const config = require('../config/config');

const verificarToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(403).json({ error: 'Se requiere un token de autenticación' });
  }

  try {
    const decodificado = jwt.verify(token, config.jwtSecret);
    req.user = decodificado;
    next(); 
  } catch (error) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
};

module.exports = verificarToken;