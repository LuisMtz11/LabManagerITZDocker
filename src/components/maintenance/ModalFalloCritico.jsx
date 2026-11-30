import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import Swal from '../../utils/alert';
import { authFetch } from './Mantenimientoapi';
 
// Fecha local YYYY-MM-DD (toISOString usaría UTC y de noche daría el día siguiente)
const hoy = () => new Date().toLocaleDateString('en-CA');
 
// Reporte rápido de una falla grave: crea un mantenimiento Correctivo en Pendiente.
// El prefijo [CRÍTICO] permite distinguirlo en el historial.
export default function ModalFalloCritico({ equipo, onCerrar, onReportado }) {
  const [descripcion, setDescripcion] = useState('');
  const [enviando, setEnviando] = useState(false);
 
  const handleSubmit = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const res = await authFetch('/mantenimiento', {
        method: 'POST',
        body: JSON.stringify({
          equipo_id: equipo.id_scomp,
          fecha:     hoy(),
          tipo:      'Correctivo',
          problema:  `[CRÍTICO] ${descripcion.trim()}`,
          acciones:  '',
          estado:    'Pendiente',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Swal.fire('Fallo reportado', 'El equipo quedó en mantenimiento', 'success');
        onCerrar();
        await onReportado();
      } else {
        Swal.fire('Error', data.error || 'No se pudo reportar el fallo', 'error');
      }
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setEnviando(false);
    }
  };
 
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-800 flex items-center gap-2">
            <AlertTriangle size={18} className="text-red-600" /> Reportar fallo crítico
          </h3>
          <button onClick={onCerrar} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
 
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-xs text-red-700">
            Se registrará un mantenimiento <strong>Correctivo</strong> en estado Pendiente y el equipo{' '}
            <strong>{equipo.id_scomp}</strong> pasará a "En mantenimiento".
          </div>
 
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">¿Qué falló? *</label>
            <textarea
              value={descripcion}
              onChange={e => setDescripcion(e.target.value)}
              required
              rows={4}
              placeholder="Ej: El equipo no enciende, huele a quemado..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 resize-none"
            />
          </div>
 
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onCerrar}
              className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando || !descripcion.trim()}
              className="flex-1 py-2.5 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {enviando ? 'Reportando...' : 'Reportar fallo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}