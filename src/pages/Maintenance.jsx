import React, { useState, useEffect } from 'react';
import { Wrench, CalendarDays, Bell, X } from 'lucide-react';
import MaintenanceForm from '../components/equipos/maintenanceForm';
import ProgramaPreventivo from '../components/maintenance/ProgramaPreventivo';
import { usePermissions } from '../hooks/usePermissions';
import { Navigate } from 'react-router-dom';
import CONFIG from '../config';

const URGENCIA_STYLES = {
  hoy:     { bar: 'bg-red-500',    text: 'text-red-700',    bg: 'bg-red-50',    label: '¡HOY!' },
  manana:  { bar: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50', label: 'Mañana' },
  pronto:  { bar: 'bg-yellow-500', text: 'text-yellow-700', bg: 'bg-yellow-50', label: 'Próximamente' },
  proximo: { bar: 'bg-blue-500',   text: 'text-blue-700',   bg: 'bg-blue-50',   label: 'Esta semana' },
};

const MaintenancePage = () => {
  const { can } = usePermissions();
  const [tabActivo, setTabActivo]             = useState('equipos');
  const [notificaciones, setNotificaciones]   = useState([]);
  const [bannerVisible, setBannerVisible]     = useState(false);

  /* ── Cargar notificaciones de programas próximos ── */
  useEffect(() => {
    const cargar = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${CONFIG.API_URL}/programa-mantenimiento/notificaciones`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.length > 0) {
            setNotificaciones(data);
            setBannerVisible(true);
          }
        }
      } catch { /* silent */ }
    };
    cargar();
  }, []);

  const tabs = [
    { id: 'equipos',   label: 'Equipos',               icon: Wrench },
    { id: 'programa',  label: 'Programa Preventivo',    icon: CalendarDays },
  ];
  const { rol } = usePermissions();
 if (rol === 'auxiliar') return <Navigate to="/" replace />;
  return (
    <div className="min-h-screen bg-gray-50">

      {/* Banner de notificaciones */}
      {bannerVisible && notificaciones.length > 0 && (
        <div className="mx-3 sm:mx-6 mt-4 bg-white rounded-xl border border-amber-200 shadow-sm overflow-hidden">
          <div className="flex items-start gap-3 p-4">
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center shrink-0 mt-0.5">
              <Bell size={15} className="text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-800 mb-2">
                {notificaciones.length} programa{notificaciones.length > 1 ? 's' : ''} de mantenimiento próximo{notificaciones.length > 1 ? 's' : ''}
              </p>
              <div className="space-y-1.5">
                {notificaciones.map(n => {
                  const style = URGENCIA_STYLES[n.urgencia] || URGENCIA_STYLES.proximo;
                  return (
                    <div key={n.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg ${style.bg}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${style.bar} shrink-0`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-700 line-clamp-1">{n.servicio}</p>
                        <p className="text-[10px] text-gray-500">{n.area_nombre} · {new Date(n.fecha_inicio).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</p>
                      </div>
                      <span className={`text-[10px] font-bold ${style.text} shrink-0`}>{style.label}</span>
                    </div>
                  );
                })}
              </div>
              {can('gestionarProgramaMantenimiento') && (
                <button
                  onClick={() => setTabActivo('programa')}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium mt-2 block"
                >
                  Ver programa preventivo →
                </button>
              )}
            </div>
            <button
              onClick={() => setBannerVisible(false)}
              className="text-gray-400 hover:text-gray-600 shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 bg-white px-3 sm:px-6 mt-4 overflow-x-auto">
        <div className="flex gap-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTabActivo(id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-all ${
                tabActivo === id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Icon size={15} />
              {label}
              {id === 'programa' && notificaciones.length > 0 && (
                <span className="ml-1 w-4 h-4 text-[10px] font-bold bg-red-500 text-white rounded-full flex items-center justify-center">
                  {notificaciones.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido del tab activo */}
      {tabActivo === 'equipos' && <MaintenanceForm />}
      {tabActivo === 'programa' && (
        <div className="p-3 sm:p-6">
          <ProgramaPreventivo />
        </div>
      )}
    </div>
  );
};

export default MaintenancePage;
