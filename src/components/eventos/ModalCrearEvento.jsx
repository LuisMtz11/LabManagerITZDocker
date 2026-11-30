import React, { useState, useEffect } from 'react';
import Swal from '../../utils/alert';
import { Calendar, X, Loader2 } from 'lucide-react';
import { authFetch } from './eventosApi';
import { inputCls, labelCls } from './eventosConstantes';
 
const FORM_VACIO = {
  nombre_evento: '', descripcion_lugar: '',
  fecha_inicio: '', fecha_fin: '', cantidad: '',
};
 
// Disponible: Activo, sin mantenimiento abierto, sin traslado pendiente y sin evento activo
// (debe coincidir con eventosM.contarEquiposDisponibles)
const estaDisponible = (eq) =>
  eq.estado === 'Activo' &&
  !eq.mantenimiento_abierto &&
  !eq.movimiento_pendiente_id &&
  !eq.evento_activo;
 
const aviso = (title) => Swal.fire({ icon: 'warning', title, confirmButtonColor: '#2563eb' });
 
// Modal: crear una solicitud de evento
export default function ModalCrearEvento({ isOpen, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  // Equipos disponibles (null mientras carga o si no se pudo saber; el servidor valida igual)
  const [disponibles, setDisponibles] = useState(null);
 
  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;
    authFetch('/equipos')
      .then(r => r.json())
      .then(eqs => {
        if (!cancelado && Array.isArray(eqs)) {
          setDisponibles(eqs.filter(estaDisponible).length);
        }
      })
      .catch(() => {});
    return () => { cancelado = true; };
  }, [isOpen]);
 
  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));
 
  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.nombre_evento || !form.fecha_inicio || !form.fecha_fin) {
      return aviso('Campos requeridos');
    }
    if (form.fecha_fin < form.fecha_inicio) {
      return aviso('La fecha fin no puede ser anterior a la de inicio');
    }
    // La base de datos exige una cantidad mayor a 0
    if (!form.cantidad || Number(form.cantidad) < 1) {
      return aviso('Indica cuántos equipos necesitas');
    }
    if (disponibles !== null && Number(form.cantidad) > disponibles) {
      return aviso(`Solo hay ${disponibles} equipo${disponibles !== 1 ? 's' : ''} disponible${disponibles !== 1 ? 's' : ''}`);
    }
 
    setLoading(true);
    try {
      const res = await authFetch('/eventos', {
        method: 'POST',
        body: JSON.stringify({ ...form, cantidad: Number(form.cantidad) }),
      });
      const data = await res.json();
      if (res.ok) {
        Swal.fire({ icon: 'success', title: 'Solicitud creada', timer: 1500, showConfirmButton: false });
        setForm(FORM_VACIO);
        onClose();
        onSuccess?.();
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: data.error, confirmButtonColor: '#2563eb' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setLoading(false);
    }
  };
 
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-xl"><Calendar size={16} className="text-blue-600" /></div>
            <h2 className="text-sm font-bold text-gray-800">Nueva Solicitud de Evento</h2>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:bg-gray-100 rounded-xl transition-colors"><X size={16} /></button>
        </div>
 
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className={labelCls}>Nombre del evento *</label>
            <input name="nombre_evento" value={form.nombre_evento} onChange={handleChange} required maxLength={100}
              placeholder="Ej. Curso de verano, Taller de robótica…" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Lugar / Descripción</label>
            <input name="descripcion_lugar" value={form.descripcion_lugar} onChange={handleChange}
              placeholder="Ej. Edificios 2 y 3 (Innovatec)" className={inputCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Fecha inicio *</label>
              <input type="date" name="fecha_inicio" value={form.fecha_inicio} onChange={handleChange} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Fecha fin *</label>
              <input type="date" name="fecha_fin" value={form.fecha_fin} onChange={handleChange} required
                min={form.fecha_inicio || undefined} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Cantidad de equipos solicitados *</label>
            <input type="number" name="cantidad" value={form.cantidad} onChange={handleChange} required
              min={1} max={disponibles ?? undefined} step={1}
              placeholder="Ej. 10" className={inputCls} />
            {disponibles !== null && (
              <p className="text-[10px] text-gray-400 mt-1">
                Equipos disponibles: <span className="font-semibold text-gray-500">{disponibles}</span>
              </p>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 shadow-md shadow-blue-100 transition-all">
              {loading ? <><Loader2 size={14} className="animate-spin" /> Guardando…</> : <><Calendar size={14} /> Crear solicitud</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
 