import React, { useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermissions';
import Swal from '../utils/alert';
import { authFetch } from '../components/eventos/eventosApi';
import EventRequestsCard from '../components/eventos/EventRequestsCard';
import EventoDetalle from '../components/eventos/EventoDetalle';
import ModalCrearEvento from '../components/eventos/ModalCrearEvento';
 
// Página de Eventos y Traslados (antes Configuration.jsx).
// Solo organiza la pantalla: lista de solicitudes a la izquierda y detalle a la derecha.
export default function Eventos() {
  const [eventoSelec, setEventoSelec] = useState(null);
  const [modalOpen,   setModalOpen]   = useState(false);
  const [verificandoDisp, setVerificandoDisp] = useState(false);
  const [refreshKey,  setRefreshKey]  = useState(0);
  const { rol } = usePermissions();

  const handleAbrirNuevaSolicitud = async () => {
    setVerificandoDisp(true);
    try {
      const res = await authFetch('/eventos/equipos-disponibles');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        Swal.fire({
          icon: 'error',
          title: 'No se pudo verificar disponibilidad',
          text: data.error || 'Inténtalo de nuevo.',
        });
        return;
      }
      const { disponibles = 0 } = await res.json();
      if (disponibles <= 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Sin equipos disponibles',
          text: 'No hay equipos disponibles en inventario (deben estar en estado Activo y sin movimientos o eventos activos).',
          confirmButtonColor: '#2563eb',
        });
        return;
      }
      setModalOpen(true);
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error de conexión',
        text: 'No se pudo verificar la disponibilidad de equipos en inventario.',
      });
    } finally {
      setVerificandoDisp(false);
    }
  };
 
  // Tras eliminar un evento: se recarga la lista y se limpia el detalle
  const handleRefresh = () => {
    setRefreshKey(k => k + 1);
    setEventoSelec(null);
  };
 
  // Tras aprobar, rechazar o finalizar: el detalle conserva la selección pero con el estado nuevo
  const handleEventoActualizado = (actualizado) => {
    if (!actualizado?.id) return;
    setEventoSelec(prev => (prev && prev.id === actualizado.id ? { ...prev, ...actualizado } : prev));
    setRefreshKey(k => k + 1);
  };
 if (rol === 'auxiliar') return <Navigate to="/" replace />;
  return (
    <div className="p-3 sm:p-6 bg-slate-50 min-h-screen w-full font-sans">
 
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-6 bg-blue-600 rounded-full" />
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              Gestión de Eventos y Traslados
            </h1>
          </div>
          <p className="text-gray-400 text-sm ml-3">
            Solicitudes temporales de equipos para eventos externos y préstamos especiales.
          </p>
        </div>
        <button
          onClick={handleAbrirNuevaSolicitud}
          disabled={verificandoDisp}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-md shadow-blue-100 disabled:opacity-60"
        >
          {verificandoDisp ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          {verificandoDisp ? 'Verificando...' : 'Nueva Solicitud'}
        </button>
      </div>
 
      {/* Lista + detalle */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:h-[calc(100vh-200px)]">
        <div className="lg:col-span-1 h-full">
          <EventRequestsCard
            refreshToken={refreshKey}
            onEventSelect={setEventoSelec}
            onEventUpdated={handleEventoActualizado}
            selectedEventId={eventoSelec?.id}
          />
        </div>
 
        <div className="lg:col-span-2 h-full overflow-y-auto">
          <EventoDetalle
            evento={eventoSelec}
            onRefresh={handleRefresh}
            onEventoActualizado={handleEventoActualizado}
          />
        </div>
      </div>
 
      <ModalCrearEvento
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => { setRefreshKey(k => k + 1); setModalOpen(false); }}
      />
    </div>
  );
}