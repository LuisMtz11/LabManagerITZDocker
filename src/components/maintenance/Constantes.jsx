import React from 'react';
import { Clock, RefreshCw, CheckCircle, XCircle, Ban } from 'lucide-react';
 
// mantenimiento.estado: 'Pendiente' | 'En proceso' | 'Resuelto' | 'Cancelado' | 'Baja'
export const ESTADOS_MANTENIMIENTO = ['Pendiente', 'En proceso', 'Resuelto', 'Cancelado', 'Baja'];
 
export const getBadgeEstadoIcon = (e) => ({
  Pendiente:    <Clock size={12} />,
  'En proceso': <RefreshCw size={12} />,
  Resuelto:     <CheckCircle size={12} />,
  Cancelado:    <XCircle size={12} />,
  Baja:         <Ban size={12} />,
}[e] ?? <CheckCircle size={12} />);
 
export const getBadgeEstadoColor = (e) => ({
  Pendiente:    'text-yellow-600',
  'En proceso': 'text-blue-600',
  Resuelto:     'text-green-600',
  Cancelado:    'text-gray-500',
  Baja:         'text-red-600',
}[e] ?? 'text-green-600');
 
// equipos.estado: 'Activo' | 'En mantenimiento' | 'Inactivo' | 'Baja' | 'Extraviado' | 'En Evento'
export const getEstadoEquipoColor = (e) => ({
  Activo:             'bg-green-100 text-green-700',
  'En mantenimiento': 'bg-orange-100 text-orange-700',
  'En Evento':        'bg-blue-100 text-blue-700',
  Inactivo:           'bg-gray-100 text-gray-600',
  Baja:               'bg-red-100 text-red-700',
  Extraviado:         'bg-red-100 text-red-700',
}[e] ?? 'bg-gray-100 text-gray-600');
 
export const getTipoIcon = (t) => ({ Correctivo: '🔧', Preventivo: '⬇️', Software: '💾' }[t] ?? '📋');
 
export const getTipoColor = (t) => ({
  Correctivo: 'border-red-400 bg-red-50',
  Preventivo: 'border-blue-400 bg-blue-50',
  Software:   'border-yellow-400 bg-yellow-50',
}[t] ?? 'border-gray-400 bg-gray-50');
 
export const motivoBadge = (motivo) => motivo === 'en_mantenimiento'
  ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">En Mantenimiento</span>
  : <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">Correctivo Pendiente</span>;
 
// Las fechas llegan como 'YYYY-MM-DD'. new Date('YYYY-MM-DD') se interpreta en UTC
// y en México se mostraría un día antes; por eso se fuerza la hora local.
export const formatearFecha = (f) => {
  if (!f) return '';
  const d = new Date(`${String(f).slice(0, 10)}T00:00:00`);
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
};
 
// Fecha y hora para las entradas de seguimiento
export const formatearFechaHora = (f) => {
  if (!f) return '';
  return new Date(f).toLocaleString('es-MX', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
};
 
// Texto del cambio que representa una entrada de seguimiento
export const textoCambio = (s) => {
  if (!s.estado_anterior) return 'Registrado';
  if (s.estado_anterior === s.estado_nuevo) return `Nota · ${s.estado_nuevo}`;
  return `${s.estado_anterior} → ${s.estado_nuevo}`;
};
 