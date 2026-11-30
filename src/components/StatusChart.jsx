import React, { useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { Activity, ShieldCheck, AlertTriangle, CalendarCheck, HelpCircle } from 'lucide-react';

const STATUS_CONFIG = [
  {
    key: 'activos',
    name: 'Operativos',
    color: '#10b981', // Emerald
    bgColor: 'bg-emerald-50',
    textColor: 'text-emerald-700',
    borderColor: 'border-emerald-200',
    icon: ShieldCheck,
  },
  {
    key: 'en_mantenimiento',
    name: 'En Mantenimiento',
    color: '#f59e0b', // Amber
    bgColor: 'bg-amber-50',
    textColor: 'text-amber-700',
    borderColor: 'border-amber-200',
    icon: AlertTriangle,
  },
  {
    key: 'en_evento',
    name: 'En Evento',
    color: '#6366f1', // Indigo
    bgColor: 'bg-indigo-50',
    textColor: 'text-indigo-700',
    borderColor: 'border-indigo-200',
    icon: CalendarCheck,
  },
  {
    key: 'otros',
    name: 'Inactivos / Bajas',
    color: '#94a3b8', // Slate
    bgColor: 'bg-slate-50',
    textColor: 'text-slate-700',
    borderColor: 'border-slate-200',
    icon: HelpCircle,
  },
];

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0].payload;
    return (
      <div className="bg-white/95 backdrop-blur-xs px-3.5 py-2.5 rounded-xl shadow-xl border border-slate-200 animate-fade-in text-xs z-50">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          <span className="font-bold text-slate-800">{item.name}</span>
        </div>
        <div className="flex justify-between gap-4 text-slate-500">
          <span>Cantidad: <strong className="text-slate-700">{item.count}</strong></span>
          <span>Proporción: <strong className="text-slate-700">{item.value}%</strong></span>
        </div>
      </div>
    );
  }
  return null;
};

export default function StatusChart({ stats }) {
  const [activeIndex, setActiveIndex] = useState(null);

  const safeStats = stats || {};
  const total = safeStats.total ?? 0;
  const activos = safeStats.activos ?? 0;
  const enMantenimiento = safeStats.en_mantenimiento ?? 0;
  const enEvento = safeStats.en_evento ?? 0;
  const inactivos = safeStats.inactivos ?? 0;
  const bajas = safeStats.dados_de_baja ?? 0;
  const extraviados = safeStats.extraviados ?? 0;

  const otrosTotal = inactivos + bajas + extraviados;

  const countsMap = {
    activos: activos,
    en_mantenimiento: enMantenimiento,
    en_evento: enEvento,
    otros: otrosTotal,
  };

  const data = STATUS_CONFIG.map((cfg) => {
    const count = countsMap[cfg.key] || 0;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      name: cfg.name,
      value: pct,
      count: count,
      color: cfg.color,
      bgColor: cfg.bgColor,
      textColor: cfg.textColor,
      borderColor: cfg.borderColor,
      icon: cfg.icon,
    };
  }).filter((item) => item.count > 0 || total === 0);

  // Si no hay datos todavía
  const chartData = data.length > 0 ? data : [
    { name: 'Sin datos', value: 100, count: 0, color: '#e2e8f0', textColor: 'text-slate-400' }
  ];

  const operatividadPct = total > 0 ? ((activos / total) * 100).toFixed(1) : 0;

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-full flex flex-col justify-between">
      {/* Encabezado */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-lg">Estado del Inventario</h3>
            <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-100">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {operatividadPct}% Operativo
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">Distribución funcional de los equipos</p>
        </div>
        <div className="w-9 h-9 rounded-xl bg-slate-50 text-slate-500 flex items-center justify-center">
          <Activity size={18} />
        </div>
      </div>

      {/* Gráfica Donut Central */}
      <div className="relative h-56 w-full flex items-center justify-center my-2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<CustomTooltip />} />
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={68}
              outerRadius={92}
              paddingAngle={chartData.length > 1 ? 3 : 0}
              dataKey="value"
              startAngle={90}
              endAngle={-270}
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.color}
                  stroke={activeIndex === index ? '#ffffff' : 'none'}
                  strokeWidth={activeIndex === index ? 3 : 0}
                  className="transition-all duration-300 cursor-pointer"
                  style={{
                    filter: activeIndex === index ? 'drop-shadow(0 4px 8px rgba(0,0,0,0.15))' : 'none',
                    transform: activeIndex === index ? 'scale(1.03)' : 'scale(1)',
                    transformOrigin: 'center center',
                  }}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        {/* Centro de la dona */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="text-3xl font-extrabold text-slate-800 tracking-tight leading-none">
            {total}
          </span>
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-1">
            Equipos Totales
          </span>
        </div>
      </div>

      {/* Lista detallada con porcentajes y barras */}
      <div className="space-y-2 mt-4 pt-4 border-t border-slate-50">
        {data.map((item, index) => {
          const Icon = item.icon || ShieldCheck;
          const isSelected = activeIndex === index;

          return (
            <div
              key={item.name}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              className={`p-2 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-between ${
                isSelected ? 'bg-slate-50 shadow-xs' : 'hover:bg-slate-50/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-xs font-semibold text-slate-700 truncate">
                  {item.name}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-slate-500 font-medium">
                  {item.count} {item.count === 1 ? 'ud.' : 'uds.'}
                </span>
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-md min-w-[42px] text-right"
                  style={{ color: item.color }}
                >
                  {item.value}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}