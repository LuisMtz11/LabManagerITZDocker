import React from 'react';
import { Monitor, CheckCircle, Wrench, Ban, Trash2, AlertTriangle, Calendar } from 'lucide-react';

const StatsCards = ({ equipos }) => {
  const stats = [
    { label: 'Total Equipos', value: equipos.length,                                            icon: <Monitor size={24} />,      color: 'blue'   },
    { label: 'Activos',       value: equipos.filter(e => e.estado === 'Activo').length,          icon: <CheckCircle size={24} />,  color: 'green'  },
    { label: 'Mantenimiento', value: equipos.filter(e => e.estado === 'En mantenimiento').length, icon: <Wrench size={24} />,       color: 'yellow' },
    { label: 'Inactivos',     value: equipos.filter(e => e.estado === 'Inactivo').length,         icon: <Ban size={24} />,          color: 'gray'   },
    { label: 'Baja',          value: equipos.filter(e => e.estado === 'Baja').length,             icon: <Trash2 size={24} />,       color: 'red'    },
    { label: 'Extraviados',   value: equipos.filter(e => e.estado === 'Extraviado').length,       icon: <AlertTriangle size={24} />, color: 'orange' },
    { label: 'En Evento',     value: equipos.filter(e => e.estado === 'En Evento').length,        icon: <Calendar size={24} />,     color: 'purple' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 sm:mb-8">
      {stats.map((s, i) => (
        <div key={i} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className={`w-12 h-12 bg-${s.color}-50 text-${s.color}-600 rounded-xl flex items-center justify-center`}>
            {s.icon}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500 mb-1">{s.label}</p>
            <p className="text-2xl font-bold text-gray-800">{s.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatsCards;