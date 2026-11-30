import React, { useState } from 'react';
import { X } from 'lucide-react';
import Swal from '../../utils/alert';
import { authFetch } from './Mantenimientoapi';
import EstadoSelector from './EstadoSelector';
  
 
// Fecha local en formato YYYY-MM-DD (toISOString usaría UTC y de noche daría el día siguiente)
const hoy = () => new Date().toLocaleDateString('en-CA');
 
// Estados que cierran el caso. 'Baja' además deja el equipo en estado Baja.
const CIERRAN = ['Resuelto', 'Cancelado', 'Baja'];
 
// Modal para dar seguimiento a un mantenimiento abierto (Pendiente o En proceso).
// Cada guardado agrega una entrada al seguimiento; no sobrescribe lo anterior.
export default function ModalActualizarRegistro({ registro, onCerrar, onActualizado }) {
  // Una vez En proceso no tiene sentido regresar a Pendiente
  const opciones = registro.estado === 'Pendiente'
    ? ['Pendiente', 'En proceso', 'Resuelto', 'Cancelado', 'Baja']
    : ['En proceso', 'Resuelto', 'Cancelado', 'Baja'];
 
  const [seleccion, setSeleccion] = useState(registro.estado);
  const [nota, setNota] = useState('');
  const [fechaSalida, setFechaSalida] = useState(hoy());
  const [guardando, setGuardando] = useState(false);
 
  const cierra = CIERRAN.includes(seleccion);
  const esBaja = seleccion === 'Baja';
  const sinCambios = seleccion === registro.estado && !nota.trim();
 
  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await authFetch(`/mantenimiento/${registro.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          estado:       seleccion,
          nota:         nota.trim(),
          fecha_salida: cierra ? fechaSalida : null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Swal.fire('Actualizado', 'Seguimiento registrado correctamente', 'success');
        onCerrar();
        await onActualizado();
      } else {
        Swal.fire('Error', data.error || 'No se pudo actualizar', 'error');
      }
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setGuardando(false);
    }
  };
 
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-800">Actualizar mantenimiento</h3>
          <button onClick={onCerrar} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
 
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {registro.acciones && (
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600">
              <span className="font-semibold text-gray-700">A realizar: </span>{registro.acciones}
            </div>
          )}
 
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Estado</label>
            <EstadoSelector estados={opciones} value={seleccion} onChange={setSeleccion} />
          </div>
 
          {esBaja && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-xs text-red-700">
              El equipo pasará a estado <strong>Baja</strong> y este mantenimiento se cerrará.
            </div>
          )}
 
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              {seleccion === 'Resuelto' ? 'Acciones realizadas *' : 'Nota de seguimiento (opcional)'}
            </label>
            <textarea
              value={nota}
              onChange={e => setNota(e.target.value)}
              required={seleccion === 'Resuelto'}
              rows={3}
              placeholder="Ej: Se reemplazó la fuente de poder..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>
 
          {cierra && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Fecha de salida</label>
              <input
                type="date"
                value={fechaSalida}
                onChange={e => setFechaSalida(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
 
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
              disabled={guardando || sinCambios}
              title={sinCambios ? 'Cambia el estado o escribe una nota' : undefined}
              className={`flex-1 py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-50 ${
                esBaja ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {guardando ? 'Guardando...' : esBaja ? 'Dar de baja' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
 