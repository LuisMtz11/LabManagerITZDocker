import React, { useState, useEffect, useCallback } from 'react';
import CONFIG from '../config';
import {
  Plus, Edit, Trash2, Search, Shield, User,
  Users as UsersIcon, X, Loader2, Eye, EyeOff, 
  Check} from 'lucide-react';
import { usePermissions, ROL_INFO, PERMISOS, IfCan } from '../hooks/usePermissions';
import { useAuth } from '../context/AuthContext';

/* ══════════════════════════════════════════════════
   Sub-componentes auxiliares
   ══════════════════════════════════════════════════ */

const RolBadge = ({ rol }) => {
  const info = ROL_INFO[rol] || ROL_INFO.auxiliar;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${info.color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${info.dot}`} />
      {info.label}
    </span>
  );
};

const StatCard = ({ label, value, icon: Icon, color }) => (
  <div className={`flex-1 min-w-[130px] bg-white rounded-xl border p-4 shadow-sm flex items-center gap-4 ${color}`}>
    <div className="p-2.5 rounded-xl bg-current/10">
      <Icon size={20} className="text-current" />
    </div>
    <div>
      <p className="text-2xl font-extrabold leading-none">{value}</p>
      <p className="text-xs opacity-70 mt-0.5 font-medium">{label}</p>
    </div>
  </div>
);

/* ══════════════════════════════════════════════════
   Panel de información de roles
   ══════════════════════════════════════════════════ */
const RolesInfoPanel = () => {
  // Agrupar permisos por rol para mostrar qué puede hacer cada uno
  const rolesConPermisos = Object.entries(ROL_INFO).map(([rol, info]) => ({
    rol,
    info,
    acciones: Object.entries(PERMISOS)
      .filter(([, roles]) => roles.includes(rol))
      .map(([accion]) => accion),
  }));

  // Labels legibles para cada acción
const ACCION_LABEL = {
  verModuloUsuarios: 'Ver y gestionar usuarios',
  crearUsuario: 'Crear usuarios',
  editarUsuario: 'Editar usuarios',
  eliminarUsuario: 'Eliminar usuarios',
  crearEquipo: 'Registrar equipos',
  editarEquipo: 'Editar equipos',
  editarUbicacionEquipo: 'Actualizar ubicación de equipos',
  eliminarEquipo: 'Eliminar equipos',
  exportarInventario: 'Exportar inventario',
  verMantenimiento: 'Ver mantenimientos',
  registrarMantenimiento: 'Registrar mantenimientos',
  registrarMovimiento: 'Registrar movimientos',
  crearEvento: 'Crear solicitudes de eventos',
  aprobarEvento: 'Aprobar/rechazar eventos',
  eliminarEvento: 'Eliminar eventos',
  asignarEquipoEvento: 'Asignar equipos a eventos',
  generarReportes: 'Generar reportes (PDF/Excel)',
};

return (
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
    <div className="flex items-center gap-2 mb-4">
      <Shield size={15} className="text-blue-600" />
      <h2 className="text-sm font-bold text-gray-800">
        Permisos por Rol
      </h2>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-gray-200">
            <th className="text-left py-3 px-3 font-bold text-gray-600">
              Permiso
            </th>

            {rolesConPermisos.map(({ rol, info }) => (
              <th
                key={rol}
                className="text-center py-3 px-4 font-bold text-gray-600 min-w-[120px]"
              >
                <div className="flex flex-col items-center gap-1">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${info.dot}`}
                  />
                  <span>{info.label}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {Object.entries(ACCION_LABEL).map(([accion, label]) => (
            <tr
              key={accion}
              className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
            >
              <td className="py-4 px-5 text-gray-600 text-sm font-medium">
                {label}
              </td>

              {rolesConPermisos.map(({ rol, acciones }) => {
                const tiene = acciones.includes(accion);

                return (
                  <td
                    key={rol}
                    className="text-center py-2.5 px-4"
                  >
                    {tiene ? (
                      <Check
                        size={16}
                        strokeWidth={2.5}
                        className="text-green-500 mx-auto"
                      />
                    ) : (
                      <X
                        size={15}
                        className="text-red-500 mx-auto"
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
};

/* ══════════════════════════════════════════════════
   Modal crear / editar usuario
   ══════════════════════════════════════════════════ */
const ModalUsuario = ({ isOpen, onClose, usuarioEditar, onSuccess,mostrarToast, miNumeroControl, refreshUser }) => {
  const esEdicion = !!usuarioEditar;
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [carreras, setCarreras] = useState([]);
  const [error, setError] = useState('');
  const esUsuarioActual = esEdicion && usuarioEditar.numero_control === miNumeroControl;
  const [form, setForm] = useState({
    numero_control: '',
    password: '',
    nombre: '',
    apellido_paterno: '',
    apellido_materno: '',
    carrera_id: '',
    rol: 'servicio',
  });

  useEffect(() => {
    if (isOpen) {
      setForm(esEdicion
        ? {
            numero_control: usuarioEditar.numero_control,
            password: '',
            nombre: usuarioEditar.nombre,
            apellido_paterno: usuarioEditar.apellido_paterno,
            apellido_materno: usuarioEditar.apellido_materno || '',
            carrera_id: usuarioEditar.carrera_id || '',
            rol: usuarioEditar.rol,
          }
        : {
            numero_control: '', password: '', nombre: '', apellido_paterno: '',
            apellido_materno: '', carrera_id: '', rol: 'servicio',
          }
      );
      setShowPass(false);

      // Cargar catálogo de carreras
      const token = localStorage.getItem('token');
      fetch(`${CONFIG.API_URL}/carreras`, { headers: { Authorization: `Bearer ${token}` } })
        .then(res => res.json())
        .then(setCarreras)
        .catch(() => setCarreras([]));
    }
  }, [isOpen, usuarioEditar]);

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(f => {
      const nuevo = { ...f, [name]: value };
      // Si cambia a un rol distinto de "servicio", limpiamos la carrera
      if (name === 'rol' && value !== 'servicio') {
        nuevo.carrera_id = '';
      }
      return nuevo;
    });
  };

  const handleSubmit = async e => {
    e.preventDefault();

    if (!/^[A-Za-z]?[0-9]{8}$/.test(form.numero_control)) {
  e.preventDefault();
  setError('');

  if (!/^[A-Za-z]?[0-9]{8}$/.test(form.numero_control)) {
    setError('Número de control inválido: 8 dígitos, o una letra seguida de 8 dígitos.');
    return;
  }
  if (!form.nombre.trim() || !form.apellido_paterno.trim()) {
    setError('Nombre y apellido paterno son requeridos.');
    return;
  }
  if (!esEdicion && !form.password) {
    setError('La contraseña es requerida para usuarios nuevos.');
    return;
  }
  if (form.rol === 'servicio' && !form.carrera_id) {
    setError('La carrera es requerida para usuarios de servicio.');
    return;
  }
}

  setLoading(true);
  try {
    const token = localStorage.getItem('token');
    const payload = {
      numero_control: form.numero_control,
      nombre: form.nombre,
      apellido_paterno: form.apellido_paterno,
      apellido_materno: form.apellido_materno || null,
      rol: form.rol,
      carrera_id: form.rol === 'servicio' ? form.carrera_id : null,
    };
    if (form.password) payload.password = form.password;

    const url    = esEdicion ? `${CONFIG.API_URL}/usuarios/${usuarioEditar.numero_control}` : `${CONFIG.API_URL}/usuarios`;
    const method = esEdicion ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (res.ok) {
      onClose();
      mostrarToast({ type: 'success', message: esEdicion ? 'Usuario actualizado' : 'Usuario creado' });
      onSuccess();
      if (esUsuarioActual) {
          if (data.nuevoToken) {
            localStorage.setItem('token', data.nuevoToken); // token fresco, con el numero_control nuevo
          }
        refreshUser(); // actualiza el AuthContext, así el Navbar refleja el nombre nuevo de inmediato
      }
    } else {
      setError(data.error || 'Ocurrió un error al guardar.');
    }
  } catch {
    setError('Error de conexión con el servidor.');
  } finally {
    setLoading(false);
  }
};

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-xl">
              <User size={16} className="text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-800">
                {esEdicion ? 'Editar Usuario' : 'Nuevo Usuario'}
              </h2>
              <p className="text-[11px] text-gray-400">
                {esEdicion ? `Editando: ${usuarioEditar.numero_control}` : 'Completa los datos del nuevo usuario'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:bg-gray-100 rounded-xl transition-colors">
            <X size={16} />
          </button>
        </div>
        {error && (
          <div className="mx-5 mt-4 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2.5">
            {error}
          </div>
        )}
        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {/* Número de control */}
        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">
            Número de control
          </label>
          <input
            name="numero_control" value={form.numero_control} onChange={handleChange}
            required
            placeholder="Ej. 21120001"
            maxLength={9}
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
        </div>

          {/* Nombre y apellidos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Nombre</label>
              <input
                name="nombre" value={form.nombre} onChange={handleChange} required
                placeholder="Nombre"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Apellido paterno</label>
              <input
                name="apellido_paterno" value={form.apellido_paterno} onChange={handleChange} required
                placeholder="Apellido paterno"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Apellido materno (opcional)</label>
            <input
              name="apellido_materno" value={form.apellido_materno} onChange={handleChange}
              placeholder="Apellido materno"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
            />
          </div>

          {/* Carrera — solo para rol servicio */}
          {form.rol === 'servicio' && (
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Carrera</label>
              <select
                name="carrera_id" value={form.carrera_id} onChange={handleChange} required
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
              >
                <option value="">Selecciona una carrera</option>
                {carreras.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
          )}
          {/* Password */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">
              Contraseña {esEdicion && <span className="normal-case font-normal text-gray-300">(dejar vacío para no cambiar)</span>}
            </label>
            <div className="relative">
              <input
                name="password" type={showPass ? 'text' : 'password'} value={form.password}
                onChange={handleChange} placeholder={esEdicion ? '••••••••' : 'Mínimo 6 caracteres'}
                className="w-full px-3 py-2.5 pr-10 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
              />
              <button type="button" onClick={() => setShowPass(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          {/* Rol */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Rol</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Object.entries(ROL_INFO).map(([rol, info]) => (
                <button
                  key={rol} type="button"
                  onClick={() => !esUsuarioActual && setForm(f => ({ ...f, rol }))}
                  disabled={esUsuarioActual}
                  className={`p-3 rounded-xl border-2 text-left transition-all
                    ${form.rol === rol
                      ? `${info.color} border-current`
                      : 'border-gray-100 bg-gray-50 hover:border-gray-200'}
                    ${esUsuarioActual ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className={`block w-2 h-2 rounded-full mb-2 ${info.dot}`} />
                  <p className="text-[11px] font-bold text-gray-700">{info.label}</p>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-gray-400 mt-2 leading-relaxed pl-1">
              {esUsuarioActual
                ? 'No puedes cambiar tu propio rol.'
                : ROL_INFO[form.rol]?.desc}
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 shadow-md shadow-blue-100 transition-all">
              {loading
                ? <><Loader2 size={14} className="animate-spin" /> Guardando…</>
                : esEdicion ? 'Guardar cambios' : 'Crear usuario'
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════
   Página principal: Users
   ══════════════════════════════════════════════════ */
export default function Users() {
  const { user, isLoading, refreshUser} = useAuth();
  const miNumeroControl = user?.numero_control;
  const { can, rol: miRol } = usePermissions();
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(null); // guarda el usuario, o null
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', message: '...' }


  const [usuarios,       setUsuarios]      = useState([]);
  const [loading,        setLoading]       = useState(true);
  const [busqueda,       setBusqueda]      = useState('');
  const [filtroRol,      setFiltroRol]     = useState('todos');
  const [modalOpen,      setModalOpen]     = useState(false);
  const [usuarioEditar,  setUsuarioEditar] = useState(null);
  const [showRoles,      setShowRoles]     = useState(false);

  /* ── Redirigir si no es admin ── */
  useEffect(() => {
    if (!can('verModuloUsuarios')) {
      window.location.href = '/inventory';
    }
  }, []);
  useEffect(() => {
  if (!toast) return;
  const timer = setTimeout(() => setToast(null), 3000);
  return () => clearTimeout(timer);
}, [toast]);

  /* ── Fetch ── */
  const fetchUsuarios = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res   = await fetch(`${CONFIG.API_URL}/usuarios/listado`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setUsuarios(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsuarios(); }, [fetchUsuarios]);

  /* ── Filtrado ── */
const usuariosFiltrados = usuarios.filter(u => {
  const t = busqueda.toLowerCase();
  const nombreCompleto = `${u.nombre} ${u.apellido_paterno} ${u.apellido_materno || ''}`.toLowerCase();
  const cumpleBusqueda = !busqueda || nombreCompleto.includes(t) || u.numero_control.includes(t);
  const cumpleRol = filtroRol === 'todos' || u.rol === filtroRol;
  return cumpleBusqueda && cumpleRol;
});

  /* ── Eliminar ── */
const handleEliminar = async (usuario) => {
  const token = localStorage.getItem('token');
  const res = await fetch(`${CONFIG.API_URL}/usuarios/${usuario.numero_control}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
  });

  setConfirmandoEliminar(null);

  if (res.ok) {
    setUsuarios(prev => prev.filter(u => u.numero_control !== usuario.numero_control));
    setToast({ type: 'success', message: 'Usuario eliminado correctamente' });
  } else {
    const data = await res.json();
    setToast({ type: 'error', message: data.error || 'Error al eliminar usuario' });
  }
};

  /* ── Stats ── */
  const totalAdmin    = usuarios.filter(u => u.rol === 'admin').length;
  const totalServicio = usuarios.filter(u => u.rol === 'servicio').length;
  const totalAuxiliar = usuarios.filter(u => u.rol === 'auxiliar').length;

if (isLoading) {
  return (
    <div className="flex justify-center items-center h-64">
      <Loader2 className="animate-spin" /> Cargando Usuarios
    </div>
  );
}

if (!can('verModuloUsuarios')) return null;

  return (
    <div className="p-3 sm:p-6 bg-slate-50 min-h-screen w-full font-sans">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-6 bg-blue-600 rounded-full" />
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Gestión de Usuarios</h1>
          </div>
          <p className="text-gray-400 text-sm ml-3">Administra las cuentas y permisos de acceso al sistema.</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={() => setShowRoles(v => !v)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 shadow-sm transition-all"
          >
            <Shield size={14} /> {showRoles ? 'Ocultar permisos' : 'Ver permisos por rol'}
          </button>
          <IfCan hacer="crearUsuario">
            <button
              onClick={() => { setUsuarioEditar(null); setModalOpen(true); }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 shadow-md shadow-blue-100 transition-all"
            >
              <Plus size={16} /> Nuevo Usuario
            </button>
          </IfCan>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Total usuarios"  value={usuarios.length} icon={UsersIcon}  color="text-gray-700 border-gray-100" />
        <StatCard label="Administradores" value={totalAdmin}      icon={Shield} color="text-purple-600 border-purple-100" />
        <StatCard label="Servicio"        value={totalServicio}   icon={User}   color="text-blue-600 border-blue-100" />
        <StatCard label="Auxiliares"      value={totalAuxiliar}   icon={User}   color="text-slate-600 border-slate-100" />
      </div>

      {/* ── Panel de roles (colapsable) ── */}
      {showRoles && <RolesInfoPanel />}

      {/* ── Filtros ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-4 flex flex-col sm:flex-row gap-3 sm:items-center">
        {/* Buscador */}
        <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" />
          <input
            type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre de usuario…"
            className="w-full pl-8 pr-4 py-2 text-xs bg-gray-50 border border-gray-100 rounded-lg outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100 transition-all"
          />
        </div>

        {/* Filtro por rol */}
        <div className="flex flex-wrap gap-2">
          {['todos', 'admin', 'servicio', 'auxiliar'].map(r => (
            <button key={r} onClick={() => setFiltroRol(r)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all capitalize
                ${filtroRol === r
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}>
              {r === 'todos' ? 'Todos' : ROL_INFO[r]?.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tabla de usuarios ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {usuariosFiltrados.length === 0 ? (
          <div className="p-16 text-center">
            <UsersIcon size={36} className="mx-auto text-gray-200 mb-3" />
            <p className="text-sm text-gray-400">Sin usuarios que coincidan</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] tracking-widest border-b border-gray-100">
              <tr>
                <th className="p-4">Usuario</th>
                <th className="p-4">Rol</th>
                <th className="p-4">Permisos clave</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {usuariosFiltrados.map(usuario => {
              const esSesionActual =
                usuario.numero_control === user?.numero_control;
                const accionesRol    = Object.entries(PERMISOS)
                  .filter(([, roles]) => roles.includes(usuario.rol))
                  .map(([accion]) => accion);

                // 3 permisos representativos para mostrar en la tabla
                const PERMISOS_DESTACADOS = {
                  admin:    ['Gestión de usuarios', 'Eliminar equipos', 'Aprobar eventos'],
                  servicio: ['Registrar mantenimiento', 'Crear equipos', 'Generar reportes'],
                  auxiliar: ['Actualizar ubicación', 'Registrar movimientos', 'Sin acceso a usuarios'],
                };

                return (
                  <tr key={usuario.numero_control} className={`transition-colors hover:bg-slate-50/50 ${esSesionActual ? 'bg-blue-50/30' : ''}`}>
                    {/* Usuario */}
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm
                          ${usuario.rol === 'admin'    ? 'bg-violet-100 text-violet-700'
                          : usuario.rol === 'servicio' ? 'bg-blue-100 text-blue-700'
                          :                              'bg-slate-100 text-slate-600'}`}>
                          {usuario.nombre?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-gray-800 text-sm flex items-center gap-2">
                            {usuario.nombre} {usuario.apellido_paterno}
                            {esSesionActual && (
                              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded-full">
                                Tú
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            {usuario.numero_control}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Rol */}
                    <td className="p-4">
                      <RolBadge rol={usuario.rol} />
                    </td>

                    {/* Permisos destacados */}
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {(PERMISOS_DESTACADOS[usuario.rol] || []).map(p => (
                          <span key={p} className="text-[10px] text-gray-500 bg-gray-50 border border-gray-100 rounded-md px-2 py-0.5">
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>

                    {/* Acciones */}
                    <td className="p-4">
                      <div className="flex justify-center gap-1">
                        <IfCan hacer="editarUsuario">
                          <button
                            onClick={() => { setUsuarioEditar(usuario); setModalOpen(true); }}
                            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar usuario"
                          >
                            <Edit size={16} />
                          </button>
                        </IfCan>
                        <IfCan hacer="eliminarUsuario">
                          <div className="relative">
                            <button
                              onClick={() => setConfirmandoEliminar(usuario)}
                              disabled={esSesionActual}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              title={esSesionActual ? 'No puedes eliminarte a ti mismo' : 'Eliminar usuario'}
                            >
                              <Trash2 size={16} />
                            </button>

                            {confirmandoEliminar?.numero_control === usuario.numero_control && (
                              <>
                                <div
                                  className="fixed inset-0 z-10"
                                  onClick={() => setConfirmandoEliminar(null)}
                                />
                                <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-lg shadow-lg border border-slate-200 z-20 animate-fade-in overflow-hidden">
                                  <div className="px-4 py-3 border-b border-slate-100">
                                    <p className="text-sm font-semibold text-slate-800">¿Eliminar usuario?</p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      {usuario.nombre} {usuario.apellido_paterno} — esta acción no se puede deshacer.
                                    </p>
                                  </div>
                                  <div className="flex">
                                    <button
                                      onClick={() => setConfirmandoEliminar(null)}
                                      className="flex-1 px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors border-r border-slate-100"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      onClick={() => handleEliminar(usuario)}
                                      className="flex-1 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                                    >
                                      Eliminar
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </IfCan>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}

        {/* Footer con total */}
        <div className="px-4 py-3 border-t border-gray-50 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-[11px] text-gray-400">
            Mostrando {usuariosFiltrados.length} de {usuarios.length} usuarios
          </p>
          <p className="text-[11px] text-gray-400">
            Sesión actual: <span className="font-bold text-gray-600">{user?.nombreCompleto}</span>
            {' '}·{' '}<RolBadge rol={miRol} />
          </p>
        </div>
      </div>

      {/* ── Modal ── */}
      <ModalUsuario
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setUsuarioEditar(null); }}
        usuarioEditar={usuarioEditar}
        onSuccess={fetchUsuarios}
        mostrarToast={setToast}
        miNumeroControl={miNumeroControl}
        refreshUser={refreshUser}
      />
      {toast && (
  <div className="fixed top-4 right-4 z-50 animate-fade-in">
    <div className={`flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium
      ${toast.type === 'success'
        ? 'bg-green-50 border-green-200 text-green-700'
        : 'bg-red-50 border-red-200 text-red-700'}`}
    >
      {toast.message}
    </div>
  </div>
)}
    </div>
  );
}