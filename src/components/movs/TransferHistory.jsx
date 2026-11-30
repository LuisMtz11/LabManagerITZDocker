import React, { useState, useMemo } from 'react';
import {
  ArrowRightLeft, CheckCircle2, Clock, Search,
  Monitor, MapPin, User, Calendar,
} from 'lucide-react';

/* ── helpers ── */
const formatDate = (d) =>
  new Date(d).toLocaleDateString('es-MX', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

/* ═══════════════════════════════════════════════════════════════
   TransferHistory
   Props:
     movimientos  – array from GET /movimientos
     equiposEvento – array from GET /eventos/:id/equipos (opcional)
                     Si se pasa, muestra las pestañas "Internos" / "Por evento"
   ═══════════════════════════════════════════════════════════════ */
const TransferHistory = ({ movimientos = [], equiposEvento = [] }) => {
  const [busqueda, setBusqueda] = useState('');
  const [tab, setTab]           = useState('internos'); // 'internos' | 'evento'

  /* ── filtrado de movimientos internos ── */
  const movsFiltrados = useMemo(() => {
    if (!busqueda.trim()) return movimientos;
    const t = busqueda.toLowerCase();
    return movimientos.filter(m =>
      m.id_scomp?.toLowerCase().includes(t)    ||
      m.marca?.toLowerCase().includes(t)        ||
      m.origen?.toLowerCase().includes(t)       ||
      m.destino?.toLowerCase().includes(t)      ||
      m.responsable?.toLowerCase().includes(t)
    );
  }, [movimientos, busqueda]);

  /* ── contadores ── */
  const enProceso  = equiposEvento.filter(e => !e.devuelto).length;
  const completado = equiposEvento.filter(e => e.devuelto).length;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm">

      {/* Header */}
      <div className="p-5 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-gray-800">Historial de Traslados</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Movimientos internos y préstamos por evento
            </p>
          </div>
          <div className="flex gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 rounded-lg border border-green-200">
              <CheckCircle2 size={11} className="text-green-600" />
              <span className="text-[11px] font-bold text-green-700">
                {movimientos.length + completado} Completados
              </span>
            </div>
            {enProceso > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 rounded-lg border border-amber-200">
                <Clock size={11} className="text-amber-600" />
                <span className="text-[11px] font-bold text-amber-700">{enProceso} En Proceso</span>
              </div>
            )}
          </div>
        </div>

        {/* Tabs (solo si hay equipos de evento) */}
        {equiposEvento.length > 0 && (
          <div className="flex border-b border-gray-100 -mb-5 mt-3">
            {[
              { key: 'internos', label: `Internos (${movimientos.length})` },
              { key: 'evento',   label: `Por Evento (${equiposEvento.length})` },
            ].map(t => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors
                  ${tab === t.key
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-400 hover:text-gray-600'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Buscador (solo en tab internos) */}
      {(tab === 'internos' || equiposEvento.length === 0) && (
        <div className="px-5 py-3 border-b border-gray-50">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" />
            <input
              type="text"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar por SCOMP, equipo, área o responsable…"
              className="w-full pl-8 pr-4 py-2 text-xs bg-gray-50 border border-gray-100 rounded-lg outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100 transition-all"
            />
          </div>
        </div>
      )}

      {/* ── TABLA MOVIMIENTOS INTERNOS ── */}
      {(tab === 'internos' || equiposEvento.length === 0) && (
        <div className="overflow-x-auto">
          {movsFiltrados.length === 0 ? (
            <div className="p-10 text-center">
              <ArrowRightLeft size={28} className="mx-auto text-gray-200 mb-2" />
              <p className="text-sm text-gray-400">Sin movimientos registrados</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] tracking-widest border-b border-gray-100">
                <tr>
                  <th className="p-3">Equipo</th>
                  <th className="p-3">Origen</th>
                  <th className="p-3">Destino</th>
                  <th className="p-3">Responsable</th>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {movsFiltrados.map(mov => (
                  <tr key={mov.id} className="hover:bg-slate-50/50 transition-colors">
                    {/* Equipo */}
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-slate-100 rounded-lg">
                          <Monitor size={12} className="text-gray-500" />
                        </div>
                        <div>
                          <p className="font-bold text-gray-700 text-[11px]">{mov.id_scomp}</p>
                          <p className="text-gray-400 text-[10px]">{mov.marca} {mov.modelo}</p>
                        </div>
                      </div>
                    </td>
                    {/* Origen → Destino */}
                    <td className="p-3">
                      <span className="flex items-center gap-1 text-gray-500">
                        <MapPin size={10} className="text-gray-300" /> {mov.origen}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="flex items-center gap-1 text-gray-700 font-semibold">
                        <MapPin size={10} className="text-blue-400" /> {mov.destino}
                      </span>
                    </td>
                    {/* Responsable */}
                    <td className="p-3">
                      <span className="flex items-center gap-1 text-gray-500">
                        <User size={10} /> {mov.responsable}
                      </span>
                    </td>
                    {/* Fecha */}
                    <td className="p-3 text-gray-400">
                      <span className="flex items-center gap-1">
                        <Calendar size={10} /> {formatDate(mov.fecha)}
                      </span>
                    </td>
                    {/* Estado — todos los movimientos internos son permanentes = Completado */}
                    <td className="p-3">
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded-full text-[10px] font-bold w-max">
                        <CheckCircle2 size={9} /> Completado
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── TABLA EQUIPOS POR EVENTO ── */}
      {tab === 'evento' && equiposEvento.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] tracking-widest border-b border-gray-100">
              <tr>
                <th className="p-3">Equipo</th>
                <th className="p-3">Sacada de</th>
                <th className="p-3">Asignada en</th>
                <th className="p-3">Área específica</th>
                <th className="p-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {equiposEvento.map((eq, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-slate-100 rounded-lg">
                        <Monitor size={12} className="text-gray-500" />
                      </div>
                      <div>
                        <p className="font-bold text-gray-700 text-[11px]">{eq.id_scomp}</p>
                        <p className="text-gray-400 text-[10px]">{eq.marca} {eq.modelo}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-gray-500">{eq.sacada_de}</td>
                  <td className="p-3 font-semibold text-gray-700">{eq.asignada_en}</td>
                  <td className="p-3 text-gray-400">{eq.destino_especifico || '—'}</td>
                  <td className="p-3">
                    {eq.devuelto ? (
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded-full text-[10px] font-bold w-max">
                        <CheckCircle2 size={9} /> Completado
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[10px] font-bold w-max">
                        <Clock size={9} /> En Proceso
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default TransferHistory;