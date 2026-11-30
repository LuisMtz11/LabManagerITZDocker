/**
 * permissions.js
 * ──────────────────────────────────────────────────────────────
 * Fuente de verdad ÚNICA para los permisos por rol.
 * Úsalo en cualquier componente con el hook usePermissions().
 *
 * Roles del sistema:
 *   admin    → acceso total
 *   servicio → gestión de equipos y mantenimiento
 *   auxiliar → solo actualizar ubicación de equipos
 * ──────────────────────────────────────────────────────────────
 */

/* ══════════════════════════════════════════════════
   Metadata de roles (UI)
   ══════════════════════════════════════════════════ */
export const ROL_INFO = {
  admin: {
    label:   'Administrador',
    color:   'bg-purple-100 text-purple-700 border-purple-200',
    dot:     'bg-purple-600',
    desc:    'Acceso total al sistema. Gestiona usuarios, equipos, eventos y configuración.',
  },
  servicio: {
    label:   'Servicio',
    color:   'bg-blue-100 text-blue-700 border-blue-200',
    dot:     'bg-blue-600',
    desc:    'Registra y edita equipos, mantenimientos y movimientos. Sin acceso a usuarios.',
  },
  auxiliar: {
    label:   'Auxiliar',
    color:   'bg-slate-100 text-slate-700 border-slate-200',
    dot:     'bg-slate-500',
    desc:    'Solo puede actualizar la ubicación física de los equipos.',
  },
};

/* ══════════════════════════════════════════════════
   Matriz de permisos
   Cada clave es una "acción" del sistema.
   El valor es el array de roles que pueden hacerla.
   ══════════════════════════════════════════════════ */
export const PERMISOS = {
  // ── Usuarios ──────────────────────────────────
  verModuloUsuarios:    ['admin'],
  crearUsuario:         ['admin'],
  editarUsuario:        ['admin'],
  eliminarUsuario:      ['admin'],

  // ── Equipos ───────────────────────────────────
  crearEquipo:          ['admin', 'servicio'],
  editarEquipo:         ['admin', 'servicio'],
  editarUbicacionEquipo:['admin', 'servicio', 'auxiliar'], // auxiliar solo puede esto
  eliminarEquipo:       ['admin'],
  exportarInventario:   ['admin', 'servicio'],

  // ── Periféricos ───────────────────────────────
  gestionarPerifericos: ['admin', 'servicio'],   // crear y editar
  eliminarPeriferico:   ['admin', 'servicio'],

  // ── Catálogos (marcas y modelos) ──────────────
  verModuloCatalogos:   ['admin'],
  gestionarCatalogos:   ['admin'],               // crear, editar y eliminar

  // ── Mantenimiento ─────────────────────────────
  verMantenimiento:              ['admin', 'servicio'],
  registrarMantenimiento:        ['admin', 'servicio'],
  gestionarProgramaMantenimiento: ['admin'],

  // ── Movimientos ───────────────────────────────
  registrarMovimiento:  ['admin', 'servicio', 'auxiliar'],

  // ── Eventos ───────────────────────────────────
  crearEvento:          ['admin', 'servicio'],
  aprobarEvento:        ['admin'],
  eliminarEvento:       ['admin'],
  asignarEquipoEvento:  ['admin', 'servicio'],

  // ── Reportes ──────────────────────────────────
  generarReportes:      ['admin', 'servicio'],
};

/* ══════════════════════════════════════════════════
   Hook principal
   ══════════════════════════════════════════════════ */
/**
 * usePermissions()
 *
 * Devuelve:
 *   rol       → string del rol actual ('admin' | 'servicio' | 'auxiliar')
 *   rolInfo   → metadata del rol (label, color, desc)
 *   can(accion) → boolean — ¿puede el usuario hacer esta acción?
 *   canAny([acciones]) → boolean — ¿puede al menos una?
 *   isAdmin   → boolean shortcut
 *   isServicio → boolean shortcut
 *   isAuxiliar → boolean shortcut
 */
import { useAuth } from '../context/AuthContext';

export const usePermissions = () => {
  const { user } = useAuth();
  const rol = user?.rol || 'auxiliar';

  const can = (accion) => {
    const permitidos = PERMISOS[accion];
    if (!permitidos) {
      console.warn(`[permissions] Acción desconocida: "${accion}"`);
      return false;
    }
    return permitidos.includes(rol);
  };

  const canAny = (acciones = []) => acciones.some(a => can(a));

  return {
    rol,
    rolInfo:    ROL_INFO[rol] || ROL_INFO.auxiliar,
    can,
    canAny,
    isAdmin:    rol === 'admin',
    isServicio: rol === 'servicio',
    isAuxiliar: rol === 'auxiliar',
  };
};

export const IfCan = ({ hacer, children, fallback = null }) => {
  const { can } = usePermissions();
  return can(hacer) ? children : fallback;
};