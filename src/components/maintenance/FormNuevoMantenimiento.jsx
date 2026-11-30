import React, { useState } from 'react';
import { Wrench, AlertCircle } from 'lucide-react';
import Swal from '../../utils/alert';
import { useAuth } from '../../context/AuthContext';
import { authFetch } from './Mantenimientoapi';
 
// Fecha local YYYY-MM-DD (toISOString usaría UTC y de noche daría el día siguiente)
const hoy = () => new Date().toLocaleDateString('en-CA');
 
const estadoInicial = () => ({
  fecha: hoy(),
  tipo: '',
  problema: '',
  acciones: '',
});
 
// Formulario para registrar un mantenimiento nuevo.
// onGuardado: se llama cuando el servidor lo guardó (el padre recarga equipo e historial).
export default function FormNuevoMantenimiento({ equipo, abierto, equipoBaja, motivoRestriccion, onGuardado, onActualizarAbierto }) {
  const { user } = useAuth();
  const nombreResponsable = `${user?.nombre || ''} ${user?.apellido_paterno || ''}`.trim();
 
  const [formData, setFormData] = useState(estadoInicial);
  const [enviando, setEnviando] = useState(false);
 
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };
 
  const handleSubmit = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const res = await authFetch('/mantenimiento', {
        method: 'POST',
        body: JSON.stringify({
          equipo_id:   equipo.id_scomp,
          fecha:       formData.fecha,
          tipo:        formData.tipo,
          problema:    formData.problema,
          acciones:    formData.acciones,
          estado:      'Pendiente', // todo mantenimiento nuevo inicia como pendiente
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Swal.fire('Éxito', 'Mantenimiento registrado', 'success');
        setFormData(estadoInicial());
        await onGuardado();
      } else {
        Swal.fire('Error', data.error || 'Error al guardar', 'error');
      }
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setEnviando(false);
    }
  };
 
  // No se registra otro mantenimiento si ya hay uno abierto, está de baja o no cumple restricciones
  if (equipoBaja || abierto || motivoRestriccion) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 flex flex-col items-center text-center gap-3">
        <div className="w-10 h-10 rounded-full bg-yellow-50 flex items-center justify-center">
          <AlertCircle size={20} className="text-yellow-600" />
        </div>
        {abierto ? (
          <>
            <h2 className="text-base font-bold text-gray-800">Ya hay un mantenimiento abierto</h2>
            <p className="text-sm text-gray-500">
              {abierto.tipo} · {abierto.estado}. Ciérralo (Resuelto, Cancelado o Dar de baja) antes de registrar uno nuevo.
            </p>
            <button
              type="button"
              onClick={() => onActualizarAbierto(abierto)}
              className="mt-1 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Actualizar mantenimiento abierto
            </button>
          </>
        ) : equipoBaja ? (
          <>
            <h2 className="text-base font-bold text-gray-800">Equipo dado de baja</h2>
            <p className="text-sm text-gray-500">Ya no se pueden registrar mantenimientos para este equipo.</p>
          </>
        ) : (
          <>
            <h2 className="text-base font-bold text-gray-800">Equipo no disponible para mantenimiento</h2>
            <p className="text-sm text-gray-500">{motivoRestriccion}</p>
          </>
        )}
      </div>
    );
  }
 
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
          <Wrench size={16} className="text-blue-600" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-800">Registrar Acción</h2>
          <p className="text-xs text-gray-500">Ingresa los detalles del mantenimiento realizado.</p>
        </div>
      </div>
 
      <div className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Fecha</label>
            <input type="date" name="fecha" value={formData.fecha} onChange={handleChange} required
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Tipo</label>
            <select name="tipo" value={formData.tipo} onChange={handleChange} required
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              <option value="" disabled>Selecciona un tipo</option>
              <option value="Preventivo">Preventivo</option>
              <option value="Correctivo">Correctivo</option>
              <option value="Software">Software</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Descripción del Problema</label>
            <textarea name="problema" value={formData.problema} onChange={handleChange} rows={3} required
              placeholder="Ej: El equipo se reinicia aleatoriamente..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Acciones a Realizar (opcional)</label>
            <textarea name="acciones" value={formData.acciones} onChange={handleChange} rows={3}
              placeholder="Ej: Limpiar ventiladores y revisar la fuente de poder..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Responsable</label>
            <div className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-600">
              {nombreResponsable}
            </div>
          </div>
          <p className="text-xs text-gray-500">
            El mantenimiento se registra como <span className="font-semibold text-yellow-600">Pendiente</span>.
            Podrás actualizar su estado y las acciones realizadas desde el historial.
          </p>
          <div className="pt-2">
            <button type="submit" disabled={enviando}
              className="w-full py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {enviando ? 'Guardando...' : 'Registrar Mantenimiento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
 