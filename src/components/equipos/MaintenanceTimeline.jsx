import React, { useState, useEffect } from 'react';
import CONFIG from '../../config';
import {
  Wrench, ShieldCheck, AlertTriangle, Clock, CheckCircle2,
  User, FileText, ChevronDown, ChevronUp, Loader2,
} from 'lucide-react';

/* ── helpers ── */
const formatDate = (d) =>
  new Date(d).toLocaleDateString('es-MX', {
    day: '2-digit', month: 'short', year: 'numeric',
  });

const TIPO_CONFIG = {
  Preventivo:  { color: 'bg-blue-500',   light: 'bg-blue-50   text-blue-700',  icon: ShieldCheck },
  Correctivo:  { color: 'bg-orange-500', light: 'bg-orange-50 text-orange-700', icon: Wrench },
  Diagnóstico: { color: 'bg-violet-500', light: 'bg-violet-50 text-violet-700', icon: AlertTriangle },
};

const ESTADO_CONFIG = {
  Pendiente: { style: 'bg-amber-50 text-amber-700 border-amber-200',  icon: Clock },
  Resuelto:  { style: 'bg-green-50 text-green-700 border-green-200',  icon: CheckCircle2 },
  default:   { style: 'bg-slate-100 text-slate-500 border-slate-200', icon: Clock },
};

const getTipoConfig  = (tipo)   => TIPO_CONFIG[tipo]   || { color: 'bg-gray-400', light: 'bg-gray-50 text-gray-600', icon: Wrench };
const getEstadoConfig = (estado) => ESTADO_CONFIG[estado] || ESTADO_CONFIG.default;

/* ═══════════════════════════════════════════════════════════════
   MaintenanceTimeline
   Props:
     equipoId  – ID del equipo (number)
     equipoTag – Etiqueta visual del equipo, e.g. "SCOMP-001"  (string, opcional)
   ═══════════════════════════════════════════════════════════════ */
const MaintenanceTimeline = ({ equipoId, equipoTag }) => {
  const [historial,  setHistorial]  = useState([]);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState(null);
  const [expandidos, setExpandidos] = useState(new Set());

  /* ── fetch ── */
  useEffect(() => {
    if (!equipoId) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        const res   = await fetch(`${CONFIG.API_URL}/mantenimiento/${equipoId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setHistorial(await res.json());
        } else {
          setError('No se pudo cargar el historial');
        }
      } catch {
        setError('Error de conexión');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [equipoId]);

  const toggleExpand = (id) => {
    setExpandidos(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  /* ── estados de carga ── */
  if (!equipoId) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
        <Wrench size={32} className="mx-auto text-gray-200 mb-2" />
        <p className="text-sm text-gray-400">Selecciona un equipo para ver su historial</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
        <Loader2 size={24} className="mx-auto text-blue-500 animate-spin mb-2" />
        <p className="text-xs text-gray-400">Cargando historial…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
        <AlertTriangle size={28} className="mx-auto text-red-300 mb-2" />
        <p className="text-sm text-red-500">{error}</p>
      </div>
    );
  }

  /* ── render principal ── */
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
      {/* Header */}
      <div className="p-5 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-gray-800">Historial de Mantenimiento</h3>
          {equipoTag && (
            <p className="text-[11px] text-gray-400 mt-0.5 font-mono">{equipoTag}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-400">{historial.length} registro{historial.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* Sin registros */}
      {historial.length === 0 ? (
        <div className="p-10 text-center">
          <FileText size={32} className="mx-auto text-gray-200 mb-2" />
          <p className="text-sm text-gray-400">Sin registros de mantenimiento</p>
          <p className="text-xs text-gray-300 mt-1">Este equipo no tiene historial aún.</p>
        </div>
      ) : (
        <div className="p-5">
          {/* Timeline */}
          <div className="relative">
            {/* Línea vertical */}
            <div className="absolute left-[19px] top-3 bottom-3 w-px bg-gray-100" />

            <div className="space-y-3">
              {historial.map((reg, idx) => {
                const tipoConf   = getTipoConfig(reg.tipo);
                const estadoConf = getEstadoConfig(reg.estado);
                const EstadoIcon = estadoConf.icon;
                const TipoIcon   = tipoConf.icon;
                const expandido  = expandidos.has(reg.id);

                return (
                  <div key={reg.id} className="relative pl-10">
                    {/* Dot en la línea */}
                    <div className={`absolute left-0 top-3.5 w-[38px] h-[38px] rounded-full ${tipoConf.color}
                      flex items-center justify-center shadow-sm border-4 border-white`}>
                      <TipoIcon size={14} className="text-white" />
                    </div>

                    {/* Card del registro */}
                    <div className={`bg-gray-50/80 rounded-xl border transition-all
                      ${expandido ? 'border-gray-200' : 'border-transparent hover:border-gray-200'}`}>
                      <button
                        onClick={() => toggleExpand(reg.id)}
                        className="w-full text-left p-4 flex items-start justify-between gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          {/* Fila superior: tipo + estado */}
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${tipoConf.light}`}>
                              {reg.tipo}
                            </span>
                            <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${estadoConf.style}`}>
                              <EstadoIcon size={9} />
                              {reg.estado}
                            </span>
                          </div>
                          {/* Problema */}
                          <p className="text-xs font-semibold text-gray-700 line-clamp-1 mb-1">
                            {reg.problema}
                          </p>
                          {/* Meta */}
                          <div className="flex items-center gap-3 text-[10px] text-gray-400">
                            <span className="flex items-center gap-1">
                              <Clock size={9} /> {formatDate(reg.fecha)}
                            </span>
                            <span className="flex items-center gap-1">
                              <User size={9} /> {reg.responsable}
                            </span>
                          </div>
                        </div>
                        <div className="text-gray-300 shrink-0 mt-1">
                          {expandido ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </div>
                      </button>

                      {/* Detalle expandido */}
                      {expandido && reg.acciones && (
                        <div className="px-4 pb-4">
                          <div className="pt-3 border-t border-gray-200">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">
                              Acciones realizadas
                            </p>
                            <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-wrap">
                              {reg.acciones}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaintenanceTimeline;