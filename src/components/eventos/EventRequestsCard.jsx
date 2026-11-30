import React, { useState, useEffect, useCallback } from 'react';
import Swal from '../../utils/alert';
import {
  Calendar, MapPin, Monitor, Clock, CheckCircle,
  XCircle, ChevronRight, AlertCircle, RefreshCw,
} from 'lucide-react';
import { authFetch, useRol } from './eventosApi';
import { ESTADO_EVENTO_STYLE, formatDateCorta } from './eventosConstantes';
 
const FILTROS = ['Pendiente', 'Aprobada', 'Todos'];
 
// Lista lateral de solicitudes de eventos.
//   onEventSelect(evento):  se llama al hacer clic en una solicitud
//   onEventUpdated(evento): se llama cuando aquí se aprueba o rechaza una solicitud
//   selectedEventId:        id de la solicitud seleccionada
//   refreshToken:           al cambiar, la lista se vuelve a cargar (sin perder la pestaña elegida)
export default function EventRequestsCard({ onEventSelect, onEventUpdated, selectedEventId, refreshToken }) {
  const [eventos, setEventos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro,  setFiltro]  = useState('Pendiente');
  const userRol = useRol();
  console.log('Rol actual:', userRol);
 
  const fetchEventos = useCallback(async () => {
    setLoading(true);
    try {
      const query = filtro !== 'Todos' ? `?estado=${filtro}` : '';
      const res = await authFetch(`/eventos${query}`);
      if (res.ok) setEventos(await res.json());
    } catch (err) {
      console.error('Error al cargar eventos:', err);
    } finally {
      setLoading(false);
    }
  }, [filtro]);
 
  useEffect(() => { fetchEventos(); }, [fetchEventos, refreshToken]);
 
  // Aprobar / rechazar (solo admin)
  const cambiarEstado = async (id, nuevoEstado, e) => {
    e.stopPropagation();
    const accion = nuevoEstado === 'Aprobada' ? 'aprobar' : 'rechazar';
    const { isConfirmed } = await Swal.fire({
      title: `¿${accion.charAt(0).toUpperCase() + accion.slice(1)} esta solicitud?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: nuevoEstado === 'Aprobada' ? '#16a34a' : '#dc2626',
      confirmButtonText: `Sí, ${accion}`,
      cancelButtonText: 'Cancelar',
    });
    if (!isConfirmed) return;
 
    try {
      const res = await authFetch(`/eventos/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        Swal.fire({ icon: 'success', title: 'Estado actualizado', timer: 1500, showConfirmButton: false });
        onEventUpdated?.(data); // el panel de detalle debe enterarse del nuevo estado
        fetchEventos();
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: data.error });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión' });
    }
  };
 
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col h-full">
 
      {/* Header */}
      <div className="p-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-gray-800">Solicitudes de Eventos</h2>
          <p className="text-[11px] text-gray-400 mt-0.5">Préstamo temporal de equipos</p>
        </div>
        <button
          onClick={fetchEventos}
          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          title="Actualizar"
        >
          <RefreshCw size={14} />
        </button>
      </div>
 
      {/* Filtro tabs */}
      <div className="flex border-b border-gray-100 px-4">
        {FILTROS.map(tab => (
          <button
            key={tab}
            onClick={() => setFiltro(tab)}
            className={`py-2.5 px-3 text-xs font-semibold border-b-2 transition-colors
              ${filtro === tab
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-400 hover:text-gray-600'}`}
          >
            {tab}
          </button>
        ))}
      </div>
 
      {/* Lista */}
      <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-xs">Cargando solicitudes…</div>
        ) : eventos.length === 0 ? (
          <div className="p-8 text-center">
            <AlertCircle size={28} className="mx-auto text-gray-200 mb-2" />
            <p className="text-xs text-gray-400">
              {filtro === 'Todos' ? 'Sin solicitudes' : `Sin solicitudes ${filtro.toLowerCase()}s`}
            </p>
          </div>
        ) : (
          eventos.map(evento => {
            const isSelected = selectedEventId === evento.id;
            return (
              <div
                key={evento.id}
                onClick={() => onEventSelect?.(evento)}
                className={`w-full text-left p-4 transition-colors hover:bg-slate-50 group cursor-pointer
                  ${isSelected ? 'bg-blue-50/60 border-l-2 border-blue-500' : 'border-l-2 border-transparent'}`}
              >
                {/* Nombre + estado */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="text-xs font-bold text-gray-800 leading-tight line-clamp-2">
                    {evento.nombre_evento}
                  </p>
                  <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border
                    ${ESTADO_EVENTO_STYLE[evento.estado] || ESTADO_EVENTO_STYLE.Pendiente}`}>
                    {evento.estado}
                  </span>
                </div>
 
                {/* Meta */}
                <div className="space-y-1">
                  {evento.descripcion_lugar && (
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                      <MapPin size={10} className="shrink-0" />
                      <span className="truncate">{evento.descripcion_lugar}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                    <Calendar size={10} className="shrink-0" />
                    <span>{formatDateCorta(evento.fecha_inicio)} → {formatDateCorta(evento.fecha_fin)}</span>
                  </div>
                  {evento.cantidad && (
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                      <Monitor size={10} className="shrink-0" />
                      <span>{evento.equipos_asignados ?? 0} de {evento.cantidad} equipo{evento.cantidad !== 1 ? 's' : ''} asignado{(evento.equipos_asignados ?? 0) !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                  {evento.solicitante && (
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                      <Clock size={10} className="shrink-0" />
                      <span>Por: {evento.solicitante}</span>
                    </div>
                  )}
                </div>
 
                {/* Acciones admin (solo en Pendiente) */}
                {userRol === 'admin' && evento.estado === 'Pendiente' && (
                  <div className="flex gap-1.5 mt-3" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={e => cambiarEstado(evento.id, 'Aprobada', e)}
                      className="flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded text-[10px] font-bold hover:bg-green-100 transition-colors border border-green-200"
                    >
                      <CheckCircle size={10} /> Aprobar
                    </button>
                    <button
                      onClick={e => cambiarEstado(evento.id, 'Rechazada', e)}
                      className="flex items-center gap-1 px-2 py-1 bg-red-50 text-red-700 rounded text-[10px] font-bold hover:bg-red-100 transition-colors border border-red-200"
                    >
                      <XCircle size={10} /> Rechazar
                    </button>
                  </div>
                )}
 
                {/* Flecha al pasar el cursor */}
                <div className="flex justify-end mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ChevronRight size={12} className="text-gray-300" />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
 