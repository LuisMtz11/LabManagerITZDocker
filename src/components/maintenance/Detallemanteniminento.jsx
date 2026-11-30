import React, { useState, useEffect, useCallback } from 'react';
import { Printer, AlertTriangle, X } from 'lucide-react';
import Swal from '../../utils/alert';
import { authFetch } from './Mantenimientoapi';
import { getEstadoEquipoColor } from './Constantes';
import FormNuevoMantenimiento from './FormNuevoMantenimiento';
import HistorialEventos from './HistorialEventos';
import ModalActualizarRegistro from './ModalActualizarRegistro';
import ModalFalloCritico from './ModalFalloCritico';
import { imprimirHistorial } from './imprimirHistorial';

// Vista 2: detalle de un equipo, formulario de nuevo mantenimiento e historial
export default function DetalleMantenimiento({ equipoBase, onVolver }) {
  const idScomp = equipoBase.id_scomp;
 
  const [equipo, setEquipo] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [registroEditando, setRegistroEditando] = useState(null);
  const [reportandoFallo, setReportandoFallo] = useState(false);
 
  // Carga inicial (con estados de carga y error)
  useEffect(() => {
    let cancelado = false;
    (async () => {
      setCargando(true);
      setError(null);
      try {
        const [resEquipo, resHist] = await Promise.all([
          authFetch(`/equipos/${idScomp}`),
          authFetch(`/mantenimiento/${idScomp}`),
        ]);
        if (!resEquipo.ok) throw new Error('Error al cargar equipo');
        const eq = await resEquipo.json();
        const hist = resHist.ok ? await resHist.json() : [];
        if (!cancelado) { setEquipo(eq); setHistorial(hist); }
      } catch (err) {
        if (!cancelado) {
          setError(err.message);
          Swal.fire('Error', err.message, 'error');
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();
    return () => { cancelado = true; };
  }, [idScomp]);
 
  // Recarga silenciosa después de guardar o actualizar un registro
  const recargar = useCallback(async () => {
    const [resEquipo, resHist] = await Promise.all([
      authFetch(`/equipos/${idScomp}`),
      authFetch(`/mantenimiento/${idScomp}`),
    ]);
    if (resEquipo.ok) setEquipo(await resEquipo.json());
    if (resHist.ok) setHistorial(await resHist.json());
  }, [idScomp]);
 
  // Mantenimiento que sigue sin cerrar (solo puede haber uno por equipo)
  const abierto = historial.find(h => h.estado === 'Pendiente' || h.estado === 'En proceso');
 
  // Un fallo crítico crea un mantenimiento nuevo, así que sigue la misma regla del formulario
  const puedeReportarFallo = !abierto && equipo?.estado !== 'Baja';
 
  const handleImprimir = () => {
    if (!imprimirHistorial(equipo, historial)) {
      Swal.fire('Ventana bloqueada', 'Permite las ventanas emergentes para imprimir el historial.', 'warning');
    }
  };
 
  if (cargando) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <p className="text-gray-500">Cargando información del equipo...</p>
    </div>
  );
 
  if (error || !equipo) return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-3">
      <p className="text-red-500">Error: {error || 'No se encontró el equipo'}</p>
      <button onClick={onVolver} className="text-sm text-blue-600 hover:text-blue-800">Volver</button>
    </div>
  );
 
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {registroEditando && (
        <ModalActualizarRegistro
          registro={registroEditando}
          onCerrar={() => setRegistroEditando(null)}
          onActualizado={recargar}
        />
      )}
 
      {reportandoFallo && (
        <ModalFalloCritico
          equipo={equipo}
          onCerrar={() => setReportandoFallo(false)}
          onReportado={recargar}
        />
      )}
 
      <div className="mb-4">
        <button onClick={onVolver} className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1">
          <X size={14} /> Cambiar equipo
        </button>
      </div>
 
      {/* Header del equipo */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-gray-900">Mantenimiento: {equipo.id_scomp}</h1>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getEstadoEquipoColor(equipo.estado)}`}>
                ● {equipo.estado}
              </span>
            </div>
            <p className="text-sm text-gray-600">
              {equipo.marca} {equipo.modelo} · S/N: {equipo.no_serie || 'N/D'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleImprimir}
              disabled={historial.length === 0}
              title={historial.length === 0 ? 'No hay registros para imprimir' : undefined}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Printer size={16} /> Imprimir Historial
            </button>
            <button
              onClick={() => setReportandoFallo(true)}
              disabled={!puedeReportarFallo}
              title={!puedeReportarFallo ? 'El equipo ya tiene un mantenimiento abierto o está de baja' : undefined}
              className="px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <AlertTriangle size={16} /> Reportar Fallo Crítico
            </button>
          </div>
        </div>
      </div>
 
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FormNuevoMantenimiento
          equipo={equipo}
          abierto={abierto}
          equipoBaja={equipo.estado === 'Baja'}
          onGuardado={recargar}
          onActualizarAbierto={setRegistroEditando}
        />
        <HistorialEventos historial={historial} onActualizar={setRegistroEditando} />
      </div>
    </div>
  );
}
 