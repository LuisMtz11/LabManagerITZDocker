import React from 'react';
import { BookOpen, ArrowRight } from 'lucide-react';

const StatsMovimientos = ({ movimientos }) => {
  const hoy    = new Date();
  const movMes = movimientos.filter(
    m => new Date(m.fecha).getMonth() === hoy.getMonth()
  ).length;
  const movAnio = movimientos.filter(
    m => new Date(m.fecha).getFullYear() === hoy.getFullYear()
  ).length;

  return (
    <div className="space-y-5">

      {/* Contadores */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: 'Este mes',  value: movMes,  color: 'text-blue-600'  },
          { label: 'Total año', value: movAnio, color: 'text-slate-700' },
        ].map(s => (
          <div key={s.label} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">
              {s.label}
            </p>
            <p className={`text-3xl font-extrabold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>


      {/* Últimos 3 movimientos */}
      {movimientos.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              Recientes
            </p>
          </div>
          <div className="divide-y divide-gray-100">
            {movimientos.slice(0, 3).map(mov => (
              <div key={mov.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-xs text-gray-800 truncate">{mov.id_scomp}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className="text-[10px] text-gray-400">{mov.origen}</span>
                    <ArrowRight size={10} className="text-gray-300 shrink-0" />
                    <span className="text-[10px] font-semibold text-blue-600">{mov.destino}</span>
                  </div>
                </div>
                <span className="text-[10px] text-gray-300 shrink-0">
                  {new Date(mov.fecha).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};

export default StatsMovimientos;