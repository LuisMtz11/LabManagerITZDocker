import React from 'react';
import { ESTADOS_MANTENIMIENTO } from './Constantes';
 
const ACTIVO = {
  Resuelto:     'bg-green-100 text-green-700 border-2 border-green-400',
  Pendiente:    'bg-yellow-100 text-yellow-700 border-2 border-yellow-400',
  'En proceso': 'bg-blue-100 text-blue-700 border-2 border-blue-400',
  Cancelado:    'bg-gray-200 text-gray-700 border-2 border-gray-400',
  Baja:         'bg-red-100 text-red-700 border-2 border-red-400',
};
 
const ETIQUETA = { Baja: 'Dar de baja' };
 
// Grupo de botones para elegir un estado.
// `estados` permite mostrar solo algunos.
export default function EstadoSelector({ value, onChange, estados = ESTADOS_MANTENIMIENTO }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {estados.map(est => (
        <button
          key={est}
          type="button"
          onClick={() => onChange(est)}
          className={`flex-1 min-w-[90px] px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            value === est ? ACTIVO[est] : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          {ETIQUETA[est] || est}
        </button>
      ))}
    </div>
  );
}
 