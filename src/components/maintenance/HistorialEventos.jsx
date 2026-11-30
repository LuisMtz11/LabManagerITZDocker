import React from 'react';
import { Calendar, Filter } from 'lucide-react';
import {
  getBadgeEstadoIcon, getBadgeEstadoColor, getTipoIcon, getTipoColor, formatearFecha, formatearFechaHora, textoCambio
} from './Constantes';

// Texto del cambio que representa una entrada de seguimiento

const TIPO_BADGE = {
  Correctivo: 'bg-red-100 text-red-700',
  Preventivo: 'bg-blue-100 text-blue-700',
};
 
function Seguimiento({ entradas }) {
  if (!entradas || entradas.length === 0) return null;
 
  return (
    <div className="mb-3 border-l-2 border-gray-200 pl-3 space-y-2.5">
      {entradas.map(s => (
        <div key={s.id} className="text-xs">
          <div className="flex items-center gap-2">
            <span className="text-gray-400">{formatearFechaHora(s.fecha)}</span>
            <span className={`font-semibold ${getBadgeEstadoColor(s.estado_nuevo)}`}>{textoCambio(s)}</span>
          </div>
          {s.nota && <p className="text-gray-700 leading-relaxed mt-0.5">{s.nota}</p>}
          {s.usuario_nombre && <p className="text-[10px] text-gray-400">{s.usuario_nombre}</p>}
        </div>
      ))}
    </div>
  );
}
 
function EventoCard({ evento, onActualizar }) {
  const editable = evento.estado === 'Pendiente' || evento.estado === 'En proceso';
 
  return (
    <div className="relative pl-12 pb-6">
      <div className={`absolute left-0 top-0 w-10 h-10 rounded-full border-4 ${getTipoColor(evento.tipo)} flex items-center justify-center text-lg z-10`}>
        {getTipoIcon(evento.tipo)}
      </div>
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded uppercase ${TIPO_BADGE[evento.tipo] || 'bg-yellow-100 text-yellow-700'}`}>
              {evento.tipo}
            </span>
            {editable && (
              <button
                onClick={() => onActualizar(evento)}
                className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 transition-colors"
              >
                Actualizar
              </button>
            )}
          </div>
          <span className="text-xs text-gray-500">{formatearFecha(evento.fecha)}</span>
        </div>
 
        <h3 className="font-bold text-sm text-gray-900 mb-2">
          {evento.problema
            ? (evento.problema.length > 60 ? evento.problema.substring(0, 60) + '...' : evento.problema)
            : 'Sin descripción'}
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed mb-3">
          <span className="font-semibold text-gray-700">A realizar: </span>
          {evento.acciones || 'Sin acciones planeadas'}
        </p>
 
        <Seguimiento entradas={evento.seguimiento} />
 
        {evento.fecha_salida && (
          <p className="text-xs text-gray-500 mb-2">Salida: {formatearFecha(evento.fecha_salida)}</p>
        )}
 
        <div className="flex items-center justify-between pt-2 border-t border-gray-200">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-bold">
              {evento.responsable?.split(' ').map(n => n[0]).join('') || 'U'}
            </div>
            <span className="text-xs text-gray-700 font-medium">{evento.responsable || 'No especificado'}</span>
          </div>
          <span className={`text-[10px] font-semibold flex items-center gap-1 ${getBadgeEstadoColor(evento.estado)}`}>
            {getBadgeEstadoIcon(evento.estado)} {evento.estado || 'Pendiente'}
          </span>
        </div>
      </div>
    </div>
  );
}
 
// Línea de tiempo con los mantenimientos del equipo
export default function HistorialEventos({ historial, onActualizar }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center">
            <Calendar size={16} className="text-purple-600" />
          </div>
          <h2 className="text-base font-bold text-gray-800">Historial de Eventos</h2>
        </div>
        <button className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-1">
          <Filter size={12} /> FILTRAR
        </button>
      </div>
 
      <div className="p-6 space-y-4 max-h-[700px] overflow-y-auto">
        {historial.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No hay eventos registrados para este equipo.</div>
        ) : (
          <div className="relative">
            <div className="absolute left-[19px] top-8 bottom-0 w-0.5 bg-gray-200" />
            {historial.map(evento => (
              <EventoCard key={evento.id} evento={evento} onActualizar={onActualizar} />
            ))}
          </div>
        )}
        <div className="text-center py-4">
          <p className="text-xs text-gray-400">
            {historial.length > 0
              ? `${historial.length} registro${historial.length > 1 ? 's' : ''} · Último: ${formatearFecha(historial[0].fecha)}`
              : 'Sin registros'}
          </p>
        </div>
      </div>
    </div>
  );
}
 