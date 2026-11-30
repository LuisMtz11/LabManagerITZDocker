import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermissions';
import EventRequestsCard from '../components/eventos/EventRequestsCard';
import EventoDetalle from '../components/eventos/EventoDetalle';
import ModalCrearEvento from '../components/eventos/ModalCrearEvento';
 
// Página de Eventos y Traslados (antes Configuration.jsx).
// Solo organiza la pantalla: lista de solicitudes a la izquierda y detalle a la derecha.
export default function Eventos() {
  const [eventoSelec, setEventoSelec] = useState(null);
  const [modalOpen,   setModalOpen]   = useState(false);
  const [refreshKey,  setRefreshKey]  = useState(0);
  const { rol } = usePermissions();
 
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
    <div className="p-8 bg-slate-50 min-h-screen w-full font-sans">
 
      {/* Header */}
      <div className="flex justify-between items-start mb-8">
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
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-md shadow-blue-100"
        >
          <Plus size={16} /> Nueva Solicitud
        </button>
      </div>
 
      {/* Lista + detalle */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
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