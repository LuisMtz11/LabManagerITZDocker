import React, { useState, useEffect, useCallback } from 'react';
import Swal from '../../utils/alert';
import {
  Calendar, Plus, Loader2, Monitor, MapPin, Users,
  CheckCircle2, Clock, Trash2, Package, Flag,
} from 'lucide-react';
import { authFetch, useRol } from './eventosApi';
import { ESTADO_EVENTO_STYLE, formatDate } from './eventosConstantes';
import ModalAsignarEquipo from './ModalAsignarEquipo';
 
// Fila de un equipo asignado al evento
function EquipoAsignado({ eq, puedeDevolver, onDevolver }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
      <div className="flex items-center gap-3">
        <div className="p-1.5 bg-white rounded-lg border border-gray-200"><Monitor size={14} className="text-gray-500" /></div>
        <div>
          <p className="text-xs font-bold text-gray-700">{eq.id_scomp}</p>
          <p className="text-[10px] text-gray-400">{eq.marca} {eq.modelo}</p>
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-3">
        <div className="sm:text-right">
          <p className="text-[10px] text-gray-400">De <span className="text-gray-600 font-medium">{eq.sacada_de}</span></p>
          <p className="text-[10px] text-gray-400">En <span className="text-gray-600 font-medium">{eq.asignada_en}</span>
            {eq.destino_especifico && <span className="text-gray-400"> · {eq.destino_especifico}</span>}
          </p>
        </div>
        {eq.devuelto ? (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded-full text-[10px] font-bold">
            <CheckCircle2 size={9} /> Devuelto
          </span>
        ) : puedeDevolver ? (
          <button onClick={() => onDevolver(eq.equipo_id)}
            className="flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-[10px] font-bold hover:bg-amber-100 transition-colors">
            <Clock size={9} /> Marcar devuelto
          </button>
        ) : (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[10px] font-bold">
            <Clock size={9} /> En evento
          </span>
        )}
      </div>
    </div>
  );
}
 
// Avisos según el estado de la solicitud
const AVISO_ESTADO = {
  Pendiente:  'La solicitud debe ser aprobada antes de poder asignar equipos.',
  Rechazada:  'Solicitud rechazada: no admite equipos.',
  Finalizada: 'Evento finalizado: ya no admite equipos.',
};
 
// Panel de detalle del evento seleccionado: datos del evento y equipos asignados
//   onRefresh:           se llama después de eliminar el evento
//   onEventoActualizado: se llama con el evento actualizado (por ejemplo al finalizarlo)
export default function EventoDetalle({ evento, onRefresh, onEventoActualizado }) {
  const [equipos,      setEquipos]      = useState([]);
  const [loadingEq,    setLoadingEq]    = useState(false);
  const [modalAsignar, setModalAsignar] = useState(false);
  const userRol = useRol();
 
  const fetchEquiposEvento = useCallback(async () => {
    if (!evento) return;
    setLoadingEq(true);
    try {
      const res = await authFetch(`/eventos/${evento.id}/equipos`);
      if (res.ok) setEquipos(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEq(false);
    }
  }, [evento?.id]);
 
  useEffect(() => { fetchEquiposEvento(); }, [fetchEquiposEvento]);
 
  const puedeOperar = userRol !== 'auxiliar';
  const aprobado    = evento?.estado === 'Aprobada';
  const pendientes  = equipos.filter(e => !e.devuelto).length;
 
  const marcarDevuelto = async (equipoId) => {
    if (!equipoId) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'El servidor no devolvió el identificador del equipo.', confirmButtonColor: '#2563eb' });
      return;
    }
    const { isConfirmed } = await Swal.fire({
      title: `¿${equipoId} ya regresó?`,
      text: 'El equipo volverá a su ubicación de origen y a estado Activo.',
      icon: 'question', showCancelButton: true, confirmButtonColor: '#2563eb',
      confirmButtonText: 'Sí, ya regresó', cancelButtonText: 'Cancelar',
    });
    if (!isConfirmed) return;
 
    const res = await authFetch(`/eventos/${evento.id}/equipos/${equipoId}/devolver`, { method: 'PATCH' });
    if (res.ok) {
      Swal.fire({ icon: 'success', title: 'Equipo marcado como devuelto', timer: 1200, showConfirmButton: false });
      fetchEquiposEvento();
    } else {
      const data = await res.json().catch(() => ({}));
      Swal.fire({ icon: 'error', title: 'Error', text: data.error || 'No se pudo marcar el equipo como devuelto', confirmButtonColor: '#2563eb' });
    }
  };
 
  const finalizarEvento = async () => {
    const { isConfirmed } = await Swal.fire({
      title: '¿Finalizar evento?',
      text: 'Ya no se podrán asignar más equipos a este evento.',
      icon: 'question', showCancelButton: true, confirmButtonColor: '#2563eb',
      confirmButtonText: 'Finalizar', cancelButtonText: 'Cancelar',
    });
    if (!isConfirmed) return;
 
    const res = await authFetch(`/eventos/${evento.id}`, {
      method: 'PUT',
      body: JSON.stringify({ estado: 'Finalizada' }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      Swal.fire({ icon: 'success', title: 'Evento finalizado', timer: 1200, showConfirmButton: false });
      onEventoActualizado?.(data);
    } else {
      Swal.fire({ icon: 'error', title: 'No se pudo finalizar', text: data.error, confirmButtonColor: '#2563eb' });
    }
  };
 
  const eliminarEvento = async () => {
    const { isConfirmed } = await Swal.fire({
      title: '¿Eliminar solicitud?', text: 'Se eliminarán también los equipos asignados.',
      icon: 'warning', showCancelButton: true, confirmButtonColor: '#dc2626', confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar',
    });
    if (!isConfirmed) return;
    const res = await authFetch(`/eventos/${evento.id}`, { method: 'DELETE' });
    if (res.ok) {
      Swal.fire({ icon: 'success', title: 'Solicitud eliminada', timer: 1200, showConfirmButton: false });
      onRefresh?.();
    } else {
      const data = await res.json().catch(() => ({}));
      Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: data.error, confirmButtonColor: '#2563eb' });
    }
  };
 
  if (!evento) return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-10 text-center flex flex-col items-center gap-3">
      <div className="p-4 bg-slate-100 rounded-2xl"><Calendar size={28} className="text-slate-400" /></div>
      <p className="text-sm text-gray-400 font-medium">Selecciona una solicitud para ver el detalle</p>
      <p className="text-xs text-gray-300">Los equipos asignados al evento aparecerán aquí.</p>
    </div>
  );
 
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
      {/* Header evento */}
      <div className="p-5 border-b border-gray-100">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h3 className="text-base font-bold text-gray-800">{evento.nombre_evento}</h3>
            {evento.descripcion_lugar && (
              <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                <MapPin size={11} /> {evento.descripcion_lugar}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${ESTADO_EVENTO_STYLE[evento.estado] || ESTADO_EVENTO_STYLE.Pendiente}`}>
              {evento.estado}
            </span>
            {userRol === 'admin' && (
              <button onClick={eliminarEvento} className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-gray-400">
          <span className="flex items-center gap-1"><Calendar size={11} /> {formatDate(evento.fecha_inicio)} → {formatDate(evento.fecha_fin)}</span>
          {evento.cantidad && <span className="flex items-center gap-1"><Monitor size={11} /> {evento.cantidad} equipo{evento.cantidad !== 1 ? 's' : ''} solicitado{evento.cantidad !== 1 ? 's' : ''}</span>}
          {evento.solicitante && <span className="flex items-center gap-1"><Users size={11} /> {evento.solicitante}</span>}
        </div>
      </div>
 
      {/* Pestaña (por ahora solo hay una) */}
      <div className="flex border-b border-gray-100 px-5">
        <div className="flex items-center gap-1.5 py-3 px-4 text-xs font-semibold border-b-2 border-blue-600 text-blue-600">
          <Monitor size={12} /> Equipos asignados
        </div>
      </div>
 
      {/* Equipos asignados */}
      <div className="p-5">
        {/* Resumen y acciones */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <p className="text-xs text-gray-400">
            {equipos.length > 0
              ? <>
                  <span className="font-semibold text-gray-600">{equipos.length}</span> asignado{equipos.length !== 1 ? 's' : ''}
                  {' · '}
                  <span className="font-semibold text-gray-600">{pendientes}</span> por devolver
                </>
              : AVISO_ESTADO[evento.estado] || ''}
          </p>
 
          {puedeOperar && aprobado && (
            <div className="flex items-center gap-2">
              <button onClick={() => setModalAsignar(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors shadow-sm shadow-blue-100">
                <Plus size={12} /> Asignar equipo
              </button>
              <button onClick={finalizarEvento}
                disabled={loadingEq || pendientes > 0}
                title={pendientes > 0 ? `Faltan ${pendientes} equipo(s) por devolver` : 'Finalizar el evento'}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-gray-600 border border-gray-200 rounded-lg text-xs font-semibold hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                <Flag size={12} /> Finalizar evento
              </button>
            </div>
          )}
        </div>
 
        {/* Si ya hay equipos, el aviso del estado va debajo */}
        {equipos.length > 0 && AVISO_ESTADO[evento.estado] && (
          <p className="text-xs text-gray-400 mb-3">{AVISO_ESTADO[evento.estado]}</p>
        )}
 
        {loadingEq ? (
          <div className="text-center py-8"><Loader2 size={18} className="animate-spin text-blue-400 mx-auto" /></div>
        ) : equipos.length === 0 ? (
          <div className="text-center py-8">
            <Package size={28} className="mx-auto text-gray-200 mb-2" />
            <p className="text-sm text-gray-400">Sin equipos asignados a este evento</p>
          </div>
        ) : (
          <div className="space-y-2">
            {equipos.map((eq, idx) => (
              <EquipoAsignado key={eq.equipo_id ?? idx} eq={eq} puedeDevolver={puedeOperar} onDevolver={marcarDevuelto} />
            ))}
          </div>
        )}
      </div>
 
      <ModalAsignarEquipo
        isOpen={modalAsignar}
        onClose={() => setModalAsignar(false)}
        onSuccess={() => { setModalAsignar(false); fetchEquiposEvento(); }}
        eventoId={evento.id}
        solicitados={evento.cantidad}
        asignados={equipos.length}
      />
    </div>
  );
}
 