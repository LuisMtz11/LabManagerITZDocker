import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Monitor, ArrowRight, User, Calendar, ArrowLeftRight, Clock } from 'lucide-react';

export default function RecentActivity({ movimientos = [] }) {
  const navigate = useNavigate();

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-full font-sans flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-lg">Actividad Reciente</h3>
              <p className="text-xs text-slate-400">Últimos movimientos registrados en el laboratorio</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/movements')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
          >
            Ver historial
            <ArrowRight size={14} />
          </button>
        </div>

        {movimientos.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
              <ArrowLeftRight size={22} />
            </div>
            <p className="text-sm font-semibold text-slate-600">Sin movimientos recientes</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              Los traslados y reubicaciones de equipos aparecerán listados aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-slate-400 text-[11px] uppercase tracking-wider border-b border-slate-100">
                  <th className="pb-3 font-bold">Equipo</th>
                  <th className="pb-3 font-bold">Trayectoria (Origen → Destino)</th>
                  <th className="pb-3 font-bold">Responsable</th>
                  <th className="pb-3 font-bold text-right">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {movimientos.map((mov) => {
                  return (
                    <tr
                      key={mov.id}
                      className="group hover:bg-slate-50/70 transition-colors rounded-xl"
                    >
                      {/* Equipo */}
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <Monitor size={17} strokeWidth={2.2} />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                              {mov.id_scomp}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate max-w-[140px]">
                              {mov.marca || ''} {mov.modelo || ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Trayectoria */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                            {mov.origen || 'Sin origen'}
                          </span>
                          <ArrowRight size={13} className="text-slate-400 shrink-0" />
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
                            {mov.destino || 'Sin destino'}
                          </span>
                        </div>
                        {mov.motivo && (
                          <p className="text-[11px] text-slate-400 italic mt-1 truncate max-w-[220px]">
                            {mov.motivo}
                          </p>
                        )}
                      </td>

                      {/* Responsable */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                          <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {mov.responsable
                              ? mov.responsable.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
                              : 'U'}
                          </div>
                          <span className="truncate max-w-[140px]">
                            {mov.responsable || 'Usuario'}
                          </span>
                        </div>
                      </td>

                      {/* Fecha */}
                      <td className="py-3.5 pl-3 text-right">
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-medium bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Calendar size={12} className="text-slate-400" />
                          {mov.fecha
                            ? new Date(mov.fecha).toLocaleDateString('es-MX', {
                                day: '2-digit',
                                month: 'short',
                              })
                            : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-50 flex items-center justify-between text-xs text-slate-400">
        <span>Mostrando los últimos {movimientos.length} movimientos</span>
        <button
          onClick={() => navigate('/movements')}
          className="text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
        >
          Ir al módulo completo →
        </button>
      </div>
    </div>
  );
}