import React, { useState, useEffect, useCallback } from 'react';
import CONFIG from '../config';
import Swal from '../utils/alert';
import { FileText, Loader2 } from 'lucide-react';
import FormularioMovimiento from '../components/movs/formM';
import TablaMovimientos     from '../components/movs/TabM';
import StatsMovimientos     from '../components/movs/statsM';
import { usePermissions }   from '../hooks/usePermissions';
import { useAuth }          from '../context/AuthContext';

const EMPTY_FORM = {
  equiposSeleccionados: [],
  tipoDestino: 'area',          // 'area' | 'externo'
  destino_id: '',
  destino_edificio: '',
  destino_salon: '',
  fecha_movimiento: new Date().toISOString().slice(0, 10),
  fecha_retorno_programada: '',
  solicitante: '',
  motivo: '',
};

const Movements = () => {
  const { can }   = usePermissions();
  const { token } = useAuth();

  const [equipos,      setEquipos]     = useState([]);
  const [areas,        setAreas]       = useState([]);
  const [movimientos,  setMovimientos] = useState([]);
  const [loading,      setLoading]     = useState(true);
  const [pdfLoading,   setPdfLoading]  = useState(false);
  const [formData,     setFormData]    = useState(EMPTY_FORM);

  const headers = { Authorization: `Bearer ${token}` };

  const handleReportePDF = async () => {
    setPdfLoading(true);
    try {
      const res = await fetch(`${CONFIG.API_URL}/reportes/generate?tipo=movimientos`, { headers });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'Error al generar reporte', confirmButtonColor: '#2563eb' });
        return;
      }
      const blob = await res.blob();
      const a    = document.createElement('a');
      a.href     = URL.createObjectURL(blob);
      a.download = `movimientos-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setPdfLoading(false);
    }
  };

  /* ── fetch ── */
  const fetchData = useCallback(async () => {
    try {
      const [resEq, resMov, resAreas] = await Promise.all([
        fetch(`${CONFIG.API_URL}/equipos`,     { headers }),
        fetch(`${CONFIG.API_URL}/movimientos`, { headers }),
        fetch(`${CONFIG.API_URL}/areas`,       { headers }),
      ]);
      if (resEq.ok)    setEquipos(await resEq.json());
      if (resMov.ok)   setMovimientos(await resMov.json());
      if (resAreas.ok) setAreas(await resAreas.json());
    } catch (e) {
      console.error('Error cargando datos:', e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── submit ── */
  const handleSubmit = async e => {
    e.preventDefault();
    const {
      equiposSeleccionados, tipoDestino, destino_id, destino_edificio, destino_salon,
      fecha_movimiento, fecha_retorno_programada, solicitante, motivo
    } = formData;

    if (equiposSeleccionados.length === 0) {
      return Swal.fire({ icon: 'warning', title: 'Sin equipos', text: 'Selecciona al menos un equipo a trasladar.', confirmButtonColor: '#2563eb' });
    }
    if (tipoDestino === 'area' && !destino_id) {
      return Swal.fire({ icon: 'warning', title: 'Destino incompleto', text: 'Selecciona un laboratorio de destino.', confirmButtonColor: '#2563eb' });
    }
    if (tipoDestino === 'externo' && !destino_edificio.trim()) {
      return Swal.fire({ icon: 'warning', title: 'Destino incompleto', text: 'Indica el edificio de destino.', confirmButtonColor: '#2563eb' });
    }
    if (!fecha_movimiento || !solicitante.trim() || !motivo.trim()) {
      return Swal.fire({ icon: 'warning', title: 'Campos incompletos', text: 'Fecha, solicitante y motivo son obligatorios.', confirmButtonColor: '#2563eb' });
    }

    const payload = {
      equipos: equiposSeleccionados,
      destino_id: tipoDestino === 'area' ? Number(destino_id) : null,
      destino_edificio: tipoDestino === 'externo' ? destino_edificio.trim() : null,
      destino_salon: tipoDestino === 'externo' ? destino_salon.trim() || null : null,
      fecha_movimiento,
      fecha_retorno_programada: fecha_retorno_programada || null,
      solicitante: solicitante.trim(),
      motivo: motivo.trim(),
    };

    try {
      const response = await fetch(`${CONFIG.API_URL}/movimientos`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body:    JSON.stringify(payload),
      });
      const data = await response.json();

      if (response.ok) {
        Swal.fire({
          icon: 'success', title: 'Movimiento Registrado',
          text: data.mensaje || 'La ubicación de los equipos ha sido actualizada.',
          timer: 2000, showConfirmButton: false, timerProgressBar: true,
        });
        setFormData(EMPTY_FORM);
        fetchData();
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: data.error || 'No se pudo registrar.', confirmButtonColor: '#2563eb' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', text: 'No se pudo contactar al servidor.', confirmButtonColor: '#2563eb' });
    }
  };

  /* ── confirmar devolución ── */
  const handleConfirmarDevolucion = async (movimientoId) => {
    const res = await Swal.fire({
      title: '¿Confirmar devolución?',
      text: 'El equipo regresará a su ubicación anterior.',
      icon: 'question', showCancelButton: true,
      confirmButtonColor: '#2563eb', confirmButtonText: 'Confirmar', cancelButtonText: 'Cancelar',
    });
    if (!res.isConfirmed) return;

    try {
      const response = await fetch(`${CONFIG.API_URL}/movimientos/${movimientoId}/devolver`, {
        method: 'PATCH', headers,
      });
      const data = await response.json();

      if (response.ok) {
        Swal.fire({ icon: 'success', title: 'Devolución confirmada', timer: 1500, showConfirmButton: false });
        fetchData();
      } else {
        Swal.fire('Error', data.error || 'No se pudo confirmar la devolución', 'error');
      }
    } catch {
      Swal.fire('Error', 'Error de conexión', 'error');
    }
  };

  if (loading)
    return <div className="p-4 sm:p-8 text-center text-gray-400 font-sans text-sm">Cargando Módulo de Movimientos…</div>;

  return (
    <div className="p-3 sm:p-6 bg-slate-50 min-h-screen w-full font-sans">

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-6 bg-blue-600 rounded-full" />
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              Redistribución de Equipos
            </h1>
          </div>
          <p className="text-gray-400 text-sm ml-3">
            Gestiona el traslado de activos entre laboratorios, edificios y salones externos.
          </p>
        </div>
        {can('generarReportes') && (
          <button
            onClick={handleReportePDF}
            disabled={pdfLoading}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 text-gray-600 shadow-sm transition-colors disabled:opacity-50"
          >
            {pdfLoading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
            Reporte PDF
          </button>
        )}
      </div>

      {/* GRID PRINCIPAL */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {can('registrarMovimiento') && (
            <FormularioMovimiento
              formData={formData}
              setFormData={setFormData}
              equipos={equipos}
              areas={areas}
              onSubmit={handleSubmit}
            />
          )}
          <TablaMovimientos
            movimientos={movimientos}
            onConfirmarDevolucion={handleConfirmarDevolucion}
            puedeConfirmar={can('registrarMovimiento')}
          />
        </div>
        <StatsMovimientos movimientos={movimientos} />
      </div>

    </div>
  );
};

export default Movements;