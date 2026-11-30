import React from 'react';
import { ChevronRight } from 'lucide-react';

const VARIANTS = {
  total: {
    bgLight: 'bg-blue-50',
    textColor: 'text-blue-600',
    borderHover: 'hover:border-blue-200',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-100',
    progressBar: 'bg-blue-600',
  },
  progress: {
    bgLight: 'bg-emerald-50',
    textColor: 'text-emerald-600',
    borderHover: 'hover:border-emerald-200',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    progressBar: 'bg-emerald-500',
  },
  warning: {
    bgLight: 'bg-amber-50',
    textColor: 'text-amber-600',
    borderHover: 'hover:border-amber-200',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-100',
    progressBar: 'bg-amber-500',
  },
  users: {
    bgLight: 'bg-indigo-50',
    textColor: 'text-indigo-600',
    borderHover: 'hover:border-indigo-200',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    progressBar: 'bg-indigo-500',
  },
};

export default function StatCard({
  title,
  value,
  detail,
  type = 'total',
  icon: Icon,
  badge,
  onClick,
}) {
  const variant = VARIANTS[type] || VARIANTS.total;
  const isClickable = Boolean(onClick);

  // Extraer porcentaje del detalle si es progress
  const percentage = type === 'progress' && detail ? parseFloat(detail) : null;

  return (
    <div
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={`relative bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between transition-all duration-300 ${
        isClickable
          ? `cursor-pointer hover:-translate-y-1 hover:shadow-lg ${variant.borderHover} group`
          : ''
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-3 mb-4">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            {title}
          </span>
          {Icon && (
            <div
              className={`w-11 h-11 rounded-xl ${variant.bgLight} ${variant.textColor} flex items-center justify-center transition-transform duration-300 group-hover:scale-110 shadow-xs`}
            >
              <Icon size={20} strokeWidth={2.2} />
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-2">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-800 tracking-tight">
            {value}
          </h2>
          {badge && (
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${variant.badgeBg}`}
            >
              {badge}
            </span>
          )}
        </div>

        {percentage !== null && !isNaN(percentage) && (
          <div className="w-full bg-slate-100 h-2 rounded-full mt-4 overflow-hidden">
            <div
              className={`h-full ${variant.progressBar} rounded-full transition-all duration-700 ease-out`}
              style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
            />
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between text-xs">
        <span
          className={`font-medium ${
            type === 'warning'
              ? 'text-amber-600 font-semibold'
              : type === 'progress'
              ? 'text-emerald-600 font-semibold'
              : 'text-slate-500'
          }`}
        >
          {detail}
        </span>
        {isClickable && (
          <ChevronRight
            size={14}
            className="text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all"
          />
        )}
      </div>
    </div>
  );
}