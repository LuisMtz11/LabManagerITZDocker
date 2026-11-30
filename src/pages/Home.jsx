import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import CONFIG from '../config';
import Swal from '../utils/alert';

import StatCard from '../components/StatCard';
import RecentActivity from '../components/RecentActivity';
import StatusChart from '../components/StatusChart';

import {
  Monitor,
  CheckCircle2,
  Wrench,
  ArrowLeftRight,
  RefreshCw,
  FileSpreadsheet,
  Building2,
  ShieldCheck,
  AlertTriangle,
  CalendarCheck,
  Archive,
  AlertCircle,
} from 'lucide-react';

export default function Home() {
  const { token, user } = useAuth();
  const { rol, rolInfo } = usePermissions();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [equiposPorArea, setEquiposPorArea] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [descargando, setDescargando] = useState(false);

  const cargarDashboard = useCallback(async (isRefresh = false) => {
    if (!token) return;
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch(`${CONFIG.API_URL}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setMovimientos(data.movimientos_recientes || []);
        setEquiposPorArea(data.equipos_por_area || []);
      }
    } catch (err) {
      console.error('Error cargando dashboard:', err);
    } finally {
      setLoading(false);
      if (isRefresh) setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    cargarDashboard();
  }, [cargarDashboard]);

  const handleDescargarExcel = async () => {
    setDescargando(true);
    try {
      const res = await fetch(`${CONFIG.API_URL}/reportes/excel?tipo=inventario`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        Swal.fire({
          icon: 'error',
          title: 'Error al generar reporte',
          text: 'No se pudo generar el archivo de inventario.',
        });
        return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `inventario-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);

      Swal.toast('¡Excel descargado!', 'El inventario se generó correctamente.');
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error de conexión',
        text: 'No se pudo contactar al servidor.',
      });
    } finally {
      setDescargando(false);
    }
  };

  // Color de rol según la regla estricta:
  // Administrador = Morado / Purple
  // Servicio = Azul / Blue
  // Auxiliar = Gris / Slate
  const getRolBadgeClasses = (rolActual) => {
    switch (rolActual) {
      case 'admin':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'servicio':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'auxiliar':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getRolDotClass = (rolActual) => {
    switch (rolActual) {
      case 'admin':
        return 'bg-purple-600';
      case 'servicio':
        return 'bg-blue-600';
      case 'auxiliar':
      default:
        return 'bg-slate-500';
    }
  };

  // Skeleton de carga para evitar saltos de pantalla
  if (loading) {
    return (
      <div className="p-3 sm:p-6 bg-slate-50 min-h-screen space-y-6 sm:space-y-8 animate-pulse font-sans">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div className="space-y-2">
            <div className="h-8 bg-slate-200 rounded-lg w-48 sm:w-64" />
            <div className="h-4 bg-slate-200 rounded-lg w-64 sm:w-96 max-w-full" />
          </div>
          <div className="h-10 bg-slate-200 rounded-xl w-36" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 bg-white rounded-2xl border border-slate-100 p-6 space-y-4">
              <div className="h-4 bg-slate-200 rounded w-24" />
              <div className="h-8 bg-slate-200 rounded w-16" />
              <div className="h-3 bg-slate-100 rounded w-full" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-96 bg-white rounded-2xl border border-slate-100" />
          <div className="lg:col-span-2 h-96 bg-white rounded-2xl border border-slate-100" />
        </div>
      </div>
    );
  }

  const total = stats?.total ?? 0;
  const disponibles = stats?.activos ?? 0;
  const mantenimiento = stats?.en_mantenimiento ?? 0;
  const totalMovs = stats?.total_movimientos ?? 0;
  const enEvento = stats?.en_evento ?? 0;
  const inactivos = stats?.inactivos ?? 0;
  const bajas = stats?.dados_de_baja ?? 0;
  const extraviados = stats?.extraviados ?? 0;
  const operatividad = total > 0 ? ((disponibles / total) * 100).toFixed(1) : 0;

  const primerNombre = user?.nombre ? user.nombre.split(' ')[0] : 'Usuario';
  const rolBadgeClasses = getRolBadgeClasses(rol);
  const rolDotClass = getRolDotClass(rol);

  return (
    <div className="p-3 sm:p-6 bg-slate-50 min-h-screen space-y-6 sm:space-y-8 font-sans">
      {/* ── Encabezado Ejecutivo del Dashboard ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-100 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight">
              Hola, {primerNombre}
            </h1>
            {rolInfo?.label && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${rolBadgeClasses}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${rolDotClass}`} />
                {rolInfo.label}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Resumen operativo y monitoreo en tiempo real del laboratorio de cómputo.
          </p>
        </div>

        {/* Barra de herramientas superior */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Sistema en Línea
          </div>

          <button
            onClick={() => cargarDashboard(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
            title="Actualizar datos"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-blue-600' : ''} />
            <span>{refreshing ? 'Sincronizando…' : 'Actualizar'}</span>
          </button>

          <button
            onClick={handleDescargarExcel}
            disabled={descargando}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-all text-xs font-semibold shadow-md shadow-blue-100 cursor-pointer disabled:opacity-50 active:scale-98"
          >
            <FileSpreadsheet size={15} />
            <span>{descargando ? 'Generando…' : 'Exportar Inventario'}</span>
          </button>
        </div>
      </div>

      {/* ── Tarjetas Métricas Clave (KPIs) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Total de Equipos"
          value={total}
          detail="Catálogo general →"
          type="total"
          icon={Monitor}
          onClick={() => navigate('/inventory')}
        />
        <StatCard
          title="Equipos Operativos"
          value={disponibles}
          detail={`${operatividad}% en funcionamiento`}
          badge="Disponibles"
          type="progress"
          icon={CheckCircle2}
          onClick={() => navigate('/inventory')}
        />
        <StatCard
          title="En Mantenimiento"
          value={mantenimiento}
          detail={mantenimiento > 0 ? 'Equipos en taller →' : 'Sin incidencias críticas'}
          badge={mantenimiento > 0 ? `${mantenimiento} en revisión` : 'Al día'}
          type="warning"
          icon={Wrench}
          onClick={() => navigate('/maintenance')}
        />
        <StatCard
          title="Movimientos Registrados"
          value={totalMovs}
          detail="Historial de bitácora →"
          type="users"
          icon={ArrowLeftRight}
          onClick={() => navigate('/movements')}
        />
      </div>

      {/* ── Gráfica de Distribución + Actividad Reciente ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-1">
          <StatusChart stats={stats} />
        </div>
        <div className="lg:col-span-2">
          <RecentActivity movimientos={movimientos} />
        </div>
      </div>

      {/* ── Sección de Infraestructura: Ocupación por Laboratorio y Auditoría ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Bloque 2: Auditoría y Salud del Parque Informático */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Información del Inventario</h3>
                  <p className="text-xs text-slate-400">Auditoría global y disponibilidad técnica</p>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                {operatividad}% Operativo
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-2">
              {/* Eventos / Préstamos */}
              <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100">
                <div className="flex items-center gap-2 text-indigo-700 mb-1">
                  <CalendarCheck size={15} />
                  <span className="text-xs font-bold">En Eventos</span>
                </div>
                <div className="text-xl font-extrabold text-slate-800">
                  {enEvento}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Equipos en préstamo temporal
                </p>
              </div>

              {/* En Taller */}
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-100">
                <div className="flex items-center gap-2 text-amber-700 mb-1">
                  <Wrench size={15} />
                  <span className="text-xs font-bold">En Mantenimiento</span>
                </div>
                <div className="text-xl font-extrabold text-slate-800">
                  {mantenimiento}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  En proceso de reparación
                </p>
              </div>

              {/* Bajas / Inactivos */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 text-slate-600 mb-1">
                  <Archive size={15} />
                  <span className="text-xs font-bold">Inactivos / Bajas</span>
                </div>
                <div className="text-xl font-extrabold text-slate-800">
                  {inactivos + bajas}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Fuera de servicio operativo
                </p>
              </div>

              {/* Extraviados o anomalías */}
              <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-100">
                <div className="flex items-center gap-2 text-rose-700 mb-1">
                  <AlertCircle size={15} />
                  <span className="text-xs font-bold">Extraviados</span>
                </div>
                <div className="text-xl font-extrabold text-slate-800">
                  {extraviados}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {extraviados === 0 ? 'Sin incidencias de extravío' : 'Requiere seguimiento'}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-2 border-t border-slate-50 flex items-center justify-between text-xs text-slate-400">
            <span>Reportes ejecutivos descargables en PDF y Excel</span>
            <button
              onClick={() => navigate('/reports')}
              className="text-purple-600 hover:text-purple-700 font-semibold cursor-pointer"
            >
              Ir a reportes →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

