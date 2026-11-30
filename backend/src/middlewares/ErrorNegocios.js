// Error esperado por una regla del negocio (por ejemplo "el equipo ya está en otro evento").
// Su mensaje se le muestra al usuario tal cual y `status` es el código HTTP que se responde.
class ErrorNegocio extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.name = 'ErrorNegocio';
    this.status = status;
  }
}
 
module.exports = ErrorNegocio;
 