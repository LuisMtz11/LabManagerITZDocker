const express = require("express");
const router = express.Router();
const {loginLimiter} = require('../middlewares/loginLimiter');

const usuariosC = require("../controllers/usuariosC");
const equiposC = require("../controllers/equiposC");
const movimientosC = require("../controllers/movimientosC");
const mantenimientoC = require("../controllers/mantenimientoC");
const programaMantenimientoC = require("../controllers/programaMantenimientoC");
const areasC = require("../controllers/areasC");
const eventosC = require("../controllers/eventosC");
const reportesC = require("../controllers/reportesC");
const dashboardC = require("../controllers/dashboardC");
const carrerasC = require("../controllers/carrerasC");

const verificarToken = require("../middlewares/authMiddleware");

const marcasC = require('../controllers/marcasC');
const modelosC = require('../controllers/modelosC');
const perifericosC = require('../controllers/perifericosC');

/* ── Públicas ── */
router.post("/login", loginLimiter, usuariosC.login);
router.get('/me', verificarToken, usuariosC.obtenerUsuarioActual);

/* ── Usuarios ── */
router.put("/cambiar-password", verificarToken, usuariosC.cambiarPassword);
router.get("/usuarios/listado", verificarToken, usuariosC.obtenerUsuarios);
router.get("/usuarios/:numero_control", verificarToken, usuariosC.obtenerUsuarioPorNumeroControl);
router.post("/usuarios", verificarToken, usuariosC.crearUsuario);
router.put("/usuarios/:numero_control", verificarToken, usuariosC.actualizarUsuario);
router.delete("/usuarios/:numero_control", verificarToken, usuariosC.eliminarUsuario);

/* ── Dashboard ── */
router.get("/dashboard", verificarToken, dashboardC.obtenerDashboard);

/* ── Equipos ── */
router.get("/equipos", verificarToken, equiposC.obtenerEquipos);
router.get("/equipos/:id", verificarToken, equiposC.obtenerEquipoPorId);
router.post("/equipos", verificarToken, equiposC.crearEquipo);
router.put("/equipos/:id", verificarToken, equiposC.actualizarEquipo);
router.delete("/equipos/:id", verificarToken, equiposC.eliminarEquipo);

// --- MARCAS ---
router.get('/marcas', marcasC.obtenerMarcas);
router.get('/marcas/:id', marcasC.obtenerMarcaPorId);
router.get('/marcas/:marca_id/modelos', modelosC.obtenerModelosPorMarca);
router.post('/marcas', marcasC.crearMarca);
router.put('/marcas/:id', marcasC.actualizarMarca);
router.delete('/marcas/:id', marcasC.eliminarMarca);

// --- MODELOS ---
router.get('/modelos', modelosC.obtenerModelos);
router.get('/modelos/marca/:marca_id', modelosC.obtenerModelosPorMarca);
router.post('/modelos', modelosC.crearModelo);
router.put('/modelos/:id', modelosC.actualizarModelo);
router.delete('/modelos/:id', modelosC.eliminarModelo);

// --- PERIFÉRICOS E INCIDENCIAS ---
router.get('/perifericos', perifericosC.obtenerPerifericos);
router.post('/perifericos', perifericosC.crearPeriferico);
router.put('/perifericos/:id', perifericosC.actualizarPeriferico);
router.delete('/perifericos/:id', perifericosC.eliminarPeriferico);

router.post('/perifericos/incidencias', perifericosC.registrarIncidencia);
router.get('/perifericos/:periferico_id/incidencias', perifericosC.obtenerIncidencias);



/* ── Movimientos ── */
router.get("/movimientos", verificarToken, movimientosC.obtenerMovimientos);
router.get(
  "/movimientos/equipo/:id",
  verificarToken,
  movimientosC.obtenerHistorialEquipo,
);
router.post("/movimientos", verificarToken, movimientosC.registrarMovimiento);
router.patch(
  "/movimientos/:id/devolver",
  verificarToken,
  movimientosC.confirmarDevolucion
);
/* ── Mantenimiento ── */
// IMPORTANTE: la ruta estática debe ir ANTES de la ruta con parámetro /:equipo_id
router.get(
  "/mantenimiento/requieren-atencion",
  verificarToken,
  mantenimientoC.obtenerEquiposRequierenAtencion,
);
router.get(
  "/mantenimiento/:equipo_id",
  verificarToken,
  mantenimientoC.obtenerMantenimientosPorEquipo,
);
router.post(
  "/mantenimiento",
  verificarToken,
  mantenimientoC.crearMantenimiento,
);
router.patch(
  "/mantenimiento/:id",
  verificarToken,
  mantenimientoC.actualizarMantenimiento,
);

/* ── Programa de Mantenimiento Preventivo ── */
// IMPORTANTE: /notificaciones debe ir ANTES de /:id/completar
router.get(
  "/programa-mantenimiento/notificaciones",
  verificarToken,
  programaMantenimientoC.obtenerNotificaciones,
);
router.get(
  "/programa-mantenimiento",
  verificarToken,
  programaMantenimientoC.obtenerProgramas,
);
router.post(
  "/programa-mantenimiento",
  verificarToken,
  programaMantenimientoC.crearPrograma,
);
router.patch(
  "/programa-mantenimiento/:id/completar",
  verificarToken,
  programaMantenimientoC.completarPrograma,
);

/* ── Áreas ── */
router.get("/areas", verificarToken, areasC.obtenerAreas);
router.get("/carreras", verificarToken, carrerasC.obtenerCarreras);

/* ── Eventos / Solicitudes temporales ── */
router.get("/eventos", verificarToken, eventosC.obtenerEventos);
router.get("/eventos/:id", verificarToken, eventosC.obtenerEventoPorId);
router.post("/eventos", verificarToken, eventosC.crearEvento);
router.put("/eventos/:id", verificarToken, eventosC.actualizarEvento);
router.delete("/eventos/:id", verificarToken, eventosC.eliminarEvento);
// Equipos dentro de un evento
router.get(
  "/eventos/:id/equipos",
  verificarToken,
  eventosC.obtenerEquiposDeEvento,
);
router.post(
  "/eventos/:id/equipos",
  verificarToken,
  eventosC.asignarEquipoAEvento,
);
router.patch(
  "/eventos/:id/equipos/:equipo_id/devolver",
  verificarToken,
  eventosC.marcarEquipoDevuelto,
);

/* ── Reportes ── */
router.get("/reportes/preview", verificarToken, reportesC.getPreview);
router.get("/reportes/generate", verificarToken, reportesC.generatePDF);
router.get("/reportes/excel", verificarToken, reportesC.generateExcel);

module.exports = router;
