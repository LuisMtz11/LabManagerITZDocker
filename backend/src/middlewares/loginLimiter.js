// Registro en memoria: cuántos fallos lleva cada IP, y si está bloqueada
const intentos = new Map();

const MAX_INTENTOS = 5;
const BLOQUEO_MS = 5 * 60 * 1000; // 5 minutos de bloqueo al llegar al máximo

const loginLimiter = (req, res, next) => {
  const key = req.ip;
  const ahora = Date.now();
  const registro = intentos.get(key);

  // Si está bloqueada y el bloqueo sigue vigente, se rechaza aquí,
  // ANTES de que el login se procese.
  if (registro && registro.bloqueadoHasta && registro.bloqueadoHasta > ahora) {

    return res.status(429).json({
      error: "Has superado el número de intentos permitidos. Acceso bloqueado por 5 minutos.",
      bloqueado: true,
    });
  }

  // Si el bloqueo ya expiró, limpiamos el registro viejo
  if (registro && registro.bloqueadoHasta && registro.bloqueadoHasta <= ahora) {
    intentos.delete(key);
  }

  next(); // deja pasar la petición, el login se procesa normal
};

// Se llama SOLO cuando el login realmente falla (dentro del controlador)
const registrarFallo = (req) => {
  const key = req.ip;
  const ahora = Date.now();
  const registro = intentos.get(key) || { count: 0 };

  registro.count += 1;
  if (registro.count >= MAX_INTENTOS) {
    registro.bloqueadoHasta = ahora + BLOQUEO_MS;
  }

  intentos.set(key, registro);
  return Math.max(MAX_INTENTOS - registro.count, 0);
};

// Se llama SOLO cuando el login es exitoso
const resetIntentos = (req) => {
  intentos.delete(req.ip);
};

module.exports = { loginLimiter, registrarFallo, resetIntentos, MAX_INTENTOS };