import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, LogOut } from 'lucide-react';
import CONFIG from '../config';
import Swal from '../utils/alert';
import { useAuth } from '../context/AuthContext';

const CambiarPassword = () => {
  const { user } = useAuth();
  const esAdmin = user?.rol === 'admin';

  const [form, setForm] = useState({
    newPassword: '',
    confirmPassword: '',
    nombre: '',
    apellido_paterno: '',
    apellido_materno: '',
  });
  const [showNew, setShowNew]     = useState(false);
  const [showConf, setShowConf]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');


  const nombreMostrar = user?.nombre || 'Usuario';

  const handleChange = (e) => {
    setError('');
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (esAdmin && (!form.nombre.trim() || !form.apellido_paterno.trim())) {
      setError('Nombre y apellido paterno son obligatorios.');
      return;
    }
    if (form.newPassword.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const body = {
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      };

      // Solo se mandan estos campos si es admin
      if (esAdmin) {
        body.nombre = form.nombre;
        body.apellido_paterno = form.apellido_paterno;
        body.apellido_materno = form.apellido_materno;
      }

const res = await fetch(`${CONFIG.API_URL}/cambiar-password`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify(body),
});
const data = await res.json();

if (res.ok) {
  localStorage.setItem('token', data.token); // ← ESTA LÍNEA ES LA QUE FALTA

  await Swal.fire({
    icon: 'success',
    title: '¡Contraseña actualizada!',
    text: 'Ya puedes usar el sistema.',
    timer: 1800,
    showConfirmButton: false,
  });
  window.location.href = '/';
} else {
  setError(data.error || 'No se pudo actualizar la contraseña.');
}
    } catch {
      setError('Error de conexión. Verifica que el servidor esté corriendo.');
    } finally {
      setLoading(false);
    }
  };

  const handleCerrarSesion = () => {
    localStorage.clear();
    window.location.href = '/login';
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="bg-blue-600 px-8 py-7 text-center">
          <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
            <ShieldCheck size={28} className="text-white" />
          </div>
          <h1 className="text-xl font-extrabold text-white">Cambio de contraseña requerido</h1>
          <p className="text-blue-100 text-sm mt-1">
            Hola <strong>{nombreMostrar}</strong>, por favor completa los siguientes datos para poder acceder al sistema. Esto solo se muestra la primera vez que se accede. 
          </p>
        </div>

        {/* Form */}
        <div className="px-8 py-7 space-y-5">

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
      {esAdmin && (
        <>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Nombre</label>
            <input
              type="text" name="nombre" value={form.nombre} onChange={handleChange}
              placeholder="Tu nombre" required
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Apellido paterno</label>
            <input
              type="text" name="apellido_paterno" value={form.apellido_paterno} onChange={handleChange}
              placeholder="Apellido paterno" required
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Apellido materno (opcional)</label>
            <input
              type="text" name="apellido_materno" value={form.apellido_materno} onChange={handleChange}
              placeholder="Apellido materno"
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
            />
          </div>
        </>
      )}
            {/* Nueva contraseña */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Nueva contraseña
              </label>
              <div className="relative">
                <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type={showNew ? 'text' : 'password'}
                  name="newPassword"
                  value={form.newPassword}
                  onChange={handleChange}
                  placeholder="Mínimo 6 caracteres"
                  required
                  className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                />
                <button type="button" onClick={() => setShowNew(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* Confirmar contraseña */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Confirmar contraseña
              </label>
              <div className="relative">
                <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type={showConf ? 'text' : 'password'}
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Repite la contraseña"
                  required
                  className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                />
                <button type="button" onClick={() => setShowConf(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showConf ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 shadow-md shadow-blue-100 transition-all"
            >
              {loading ? 'Guardando...' : 'Guardar Datos'}
            </button>
          </form>

          <button
            onClick={handleCerrarSesion}
            className="w-full flex items-center justify-center gap-2 py-2 text-sm text-gray-400 hover:text-red-500 transition-colors"
          >
            <LogOut size={14} /> Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
};

export default CambiarPassword;
