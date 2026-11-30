import React, { useState, useEffect, useCallback } from 'react';
import { Wrench, CheckCircle, AlertCircle, ChevronRight, RefreshCw } from 'lucide-react';
import Swal from '../../utils/alert';
import { authFetch } from './Mantenimientoapi';
import { motivoBadge } from './Constantes';
 
// Vista 1: elegir el equipo al que se le va a dar mantenimiento
export default function SeleccionEquipo({ onSeleccionar }) {
  const [areas, setAreas] = useState([]);
 
  // Equipos que requieren atención
  const [equiposAtencion, setEquiposAtencion] = useState([]);
  const [cargandoAtencion, setCargandoAtencion] = useState(false);
  const [areaFiltroAtencion, setAreaFiltroAtencion] = useState('');
 
  // Todos los equipos de un área
  const [areaSeleccionada, setAreaSeleccionada] = useState('');
  const [equiposSugeridos, setEquiposSugeridos] = useState([]);
  const [buscandoEquipos, setBuscandoEquipos] = useState(false);
 
  // Áreas
  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/areas');
        setAreas(await res.json());
      } catch {
        Swal.fire('Error', 'No se pudieron cargar las áreas', 'error');
      }
    })();
  }, []);
 
  // Equipos que requieren atención
  const cargarAtencion = useCallback(async () => {
    setCargandoAtencion(true);
    try {
      const qs = areaFiltroAtencion ? `?area_id=${areaFiltroAtencion}` : '';
      const res = await authFetch(`/mantenimiento/requieren-atencion${qs}`);
      const data = await res.json();
      setEquiposAtencion(Array.isArray(data) ? data : []);
    } catch {
      setEquiposAtencion([]);
    } finally {
      setCargandoAtencion(false);
    }
  }, [areaFiltroAtencion]);
 
  useEffect(() => { cargarAtencion(); }, [cargarAtencion]);
 
  // Equipos del área elegida (filtrados: solo Activos y sin movimiento ni evento activo)
  useEffect(() => {
    if (!areaSeleccionada) { setEquiposSugeridos([]); return; }
    (async () => {
      setBuscandoEquipos(true);
      try {
        const res = await authFetch(`/equipos?area=${areaSeleccionada}`);
        const data = await res.json();
        const lista = Array.isArray(data) ? data : data.equipos || [];
        setEquiposSugeridos(
          lista.filter(
            eq => eq.estado === 'Activo' && !eq.movimiento_pendiente_id && !eq.evento_activo
          )
        );
      } catch {
        Swal.fire('Error', 'No se pudieron cargar los equipos', 'error');
      } finally {
        setBuscandoEquipos(false);
      }
    })();
  }, [areaSeleccionada]);
 
  return (
    <div className="min-h-screen bg-gray-50 p-3 sm:p-6 space-y-6">
 
      {/* Equipos que requieren atención */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
              <AlertCircle size={16} className="text-red-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-800">Equipos que requieren atención</h2>
              <p className="text-xs text-gray-500">En mantenimiento o con correctivo pendiente</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={areaFiltroAtencion}
              onChange={e => setAreaFiltroAtencion(e.target.value)}
              className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Todas las áreas</option>
              {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
            <button
              onClick={cargarAtencion}
              className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="Actualizar lista"
            >
              <RefreshCw size={14} className={cargandoAtencion ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
 
        <div className="p-4">
          {cargandoAtencion ? (
            <p className="text-center text-sm text-gray-400 py-4">Cargando...</p>
          ) : equiposAtencion.length === 0 ? (
            <div className="text-center py-6">
              <CheckCircle size={32} className="mx-auto text-green-300 mb-2" />
              <p className="text-sm text-gray-400">Sin equipos que requieran atención</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {equiposAtencion.map(eq => (
                <button
                  key={eq.id_scomp}
                  onClick={() => onSeleccionar(eq)}
                  className="text-left p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-all group"
                >
                  <div className="flex items-start justify-between mb-1">
                    <span className="font-bold text-sm text-gray-900 font-mono">{eq.id_scomp}</span>
                    <ChevronRight size={14} className="text-gray-300 group-hover:text-blue-500 mt-0.5 transition-colors" />
                  </div>
                  <p className="text-xs text-gray-500 mb-2">{eq.marca} {eq.modelo}</p>
                  <div className="flex items-center justify-between">
                    {motivoBadge(eq.motivo)}
                    <span className="text-[10px] text-gray-400">{eq.area_nombre}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
 
      {/* Seleccionar cualquier equipo */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
            <Wrench size={16} className="text-blue-600" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-800">Seleccionar equipo</h2>
            <p className="text-xs text-gray-500">Elige un área para ver equipos Activos sin traslado ni evento activo</p>
          </div>
        </div>
 
        <div className="p-6 space-y-4">
          <select
            value={areaSeleccionada}
            onChange={e => setAreaSeleccionada(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Selecciona un área</option>
            {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
 
          {buscandoEquipos && <p className="text-center text-gray-500 text-sm">Cargando equipos...</p>}
 
          {equiposSugeridos.length > 0 && (
            <div className="border rounded-lg max-h-60 overflow-auto divide-y">
              {equiposSugeridos.map(eq => (
                <button
                  key={eq.id_scomp}
                  onClick={() => onSeleccionar(eq)}
                  className="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-center justify-between group"
                >
                  <div>
                    <div className="font-medium text-sm">{eq.id_scomp}</div>
                    <div className="text-xs text-gray-500">{eq.marca} {eq.modelo} · {eq.area_actual || 'Sin área'}</div>
                  </div>
                  <ChevronRight size={14} className="text-gray-300 group-hover:text-blue-500 transition-colors" />
                </button>
              ))}
            </div>
          )}
 
          {areaSeleccionada && equiposSugeridos.length === 0 && !buscandoEquipos && (
            <p className="text-center text-gray-500 text-sm">
              No hay equipos elegibles en esta área (deben estar Activos y sin movimiento ni evento activo).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
 