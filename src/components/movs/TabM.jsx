import React, { useState } from 'react';
import { Search, ArrowRight, MessageSquare, X, CheckCircle2, AlertTriangle, Filter } from 'lucide-react';
 
// Las fechas de tipo DATE llegan como '2026-10-03' o como '2026-10-03T06:00:00.000Z'.
// Pasarlas directo a new Date(...) las puede correr un día por la zona horaria; por eso se toma
// solo la parte de fecha y se lee como día local.
const soloFecha = (d) => (d ? String(d).slice(0, 10) : '');
const formatearDia = (d) => (d
  ? new Date(`${soloFecha(d)}T00:00:00`).toLocaleDateString('es-MX')
  : '—');
const hoyLocal = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD de hoy, en hora local
 
// Día del movimiento (el que se muestra en la columna Fecha), en formato YYYY-MM-DD
const diaDelMovimiento = (m) =>
  m.fecha_movimiento
    ? soloFecha(m.fecha_movimiento)
    : (m.fecha ? new Date(m.fecha).toLocaleDateString('en-CA') : '');
 
const TablaMovimientos = ({ movimientos, onConfirmarDevolucion, puedeConfirmar }) => {
  const [busqueda,      setBusqueda]      = useState('');
  const [motivoAbierto, setMotivoAbierto] = useState(null);
  
  // Estados para el nuevo filtro
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtros, setFiltros] = useState({
    fechaDesde: '',
    fechaHasta: '',
    estado: 'todos' // 'todos', 'completado', 'proceso', 'vencido'
  });
 
  const handleFiltroChange = (e) => {
    setFiltros(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };
 
  const limpiarFiltros = () => {
    setFiltros({ fechaDesde: '', fechaHasta: '', estado: 'todos' });
  };
 
  const hayFiltrosActivos = filtros.fechaDesde || filtros.fechaHasta || filtros.estado !== 'todos';
 
  // Vencido: la fecha límite ya pasó (el mismo día del límite todavía no cuenta como vencido)
  const vencido = (mov) =>
    !mov.devuelto && mov.fecha_retorno_programada && soloFecha(mov.fecha_retorno_programada) < hoyLocal();
 
  // Lógica combinada de Búsqueda + Filtros
  const movimientosFiltrados = movimientos.filter(m => {
    // 1. Búsqueda por texto
    if (busqueda.trim() !== '') {
      const t = busqueda.toLowerCase();
      const coincide = 
        m.id_scomp?.toLowerCase().includes(t) ||
        m.responsable?.toLowerCase().includes(t) ||
        m.solicitante?.toLowerCase().includes(t) ||
        m.evento?.toLowerCase().includes(t);
      if (!coincide) return false;
    }
 
    // 2. Filtro por fechas (la misma fecha que se muestra en la columna Fecha)
    const dia = diaDelMovimiento(m);
    if (filtros.fechaDesde && dia < filtros.fechaDesde) return false;
    if (filtros.fechaHasta && dia > filtros.fechaHasta) return false;
 
    // 3. Filtro por estado
    if (filtros.estado === 'completado' && !m.devuelto) return false;
    if (filtros.estado === 'proceso' && m.devuelto) return false;
    if (filtros.estado === 'vencido' && !vencido(m)) return false;
 
    return true;
  });
 
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
 
      {/* Cabecera y Controles */}
      <div className="px-4 sm:px-6 py-4 border-b border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <h3 className="text-sm font-bold text-gray-800">Historial de Traslados</h3>
          
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Buscar SCOMP, usuario, solicitante o evento…"
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
                className="pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none w-full sm:w-72 transition-all"
              />
            </div>
            
            <button 
              onClick={() => setMostrarFiltros(!mostrarFiltros)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                mostrarFiltros || hayFiltrosActivos 
                  ? 'bg-blue-50 text-blue-600 border-blue-200' 
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Filter size={13} />
              Filtros
              {hayFiltrosActivos && <span className="w-2 h-2 rounded-full bg-blue-500"></span>}
            </button>
          </div>
        </div>
 
        {/* Panel Expandible de Filtros */}
        {mostrarFiltros && (
          <div className="mt-4 p-3 bg-slate-50 border border-slate-100 rounded-lg grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Fecha Desde</label>
              <input 
                type="date" 
                name="fechaDesde"
                value={filtros.fechaDesde}
                onChange={handleFiltroChange}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md outline-none focus:border-blue-300"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Fecha Hasta</label>
              <input 
                type="date" 
                name="fechaHasta"
                value={filtros.fechaHasta}
                onChange={handleFiltroChange}
                min={filtros.fechaDesde}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md outline-none focus:border-blue-300"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Estado</label>
              <select 
                name="estado"
                value={filtros.estado}
                onChange={handleFiltroChange}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md outline-none focus:border-blue-300 bg-white"
              >
                <option value="todos">Todos los estados</option>
                <option value="completado">Devueltos / Completados</option>
                <option value="proceso">Pendientes de devolución</option>
                <option value="vencido">Vencidos</option>
              </select>
            </div>
            {hayFiltrosActivos && (
              <div className="md:col-span-3 flex justify-end mt-1">
                <button 
                  onClick={limpiarFiltros}
                  className="flex items-center gap-1 text-[11px] text-red-500 hover:text-red-700 font-semibold"
                >
                  <X size={12} /> Limpiar filtros
                </button>
              </div>
            )}
          </div>
        )}
      </div>
 
      {/* Tabla */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-gray-50 text-gray-400 font-bold border-b border-gray-100 uppercase text-[10px] tracking-widest">
            <tr>
              <th className="p-4">Fecha</th>
              <th className="p-4">Equipo</th>
              <th className="p-4">Ruta</th>
              <th className="p-4">Solicitante</th>
              <th className="p-4">Confirmó</th>
              <th className="p-4">Regreso</th>
              <th className="p-4 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {movimientosFiltrados.map(mov => (
              <tr key={mov.id} className="hover:bg-slate-50/60 transition-colors">
 
                {/* Fecha */}
                <td className="p-4">
                  <div className="font-medium text-gray-700 text-xs">
                    {formatearDia(mov.fecha_movimiento)}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    {new Date(mov.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </td>
 
                {/* Equipo */}
                <td className="p-4">
                  <div className="font-bold text-blue-600 text-sm">{mov.id_scomp}</div>
                  <div className="text-[11px] text-gray-400">{mov.marca} {mov.modelo}</div>
                </td>
 
                {/* Ruta + popover de motivo */}
                <td className="p-4">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md text-xs font-semibold">
                      {mov.origen || 'N/A'}
                    </span>
                    <ArrowRight size={12} className="text-gray-300 shrink-0" />
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md text-xs font-semibold">
                      {mov.destino}
                    </span>
 
                    <div className="relative ml-1">
                      <button
                        onClick={() => setMotivoAbierto(motivoAbierto === mov.id ? null : mov.id)}
                        className={`p-1 rounded-md transition-colors ${
                          motivoAbierto === mov.id
                            ? 'bg-blue-100 text-blue-600'
                            : 'text-gray-300 hover:text-blue-500 hover:bg-blue-50'
                        }`}
                        title="Ver motivo"
                      >
                        <MessageSquare size={13} />
                      </button>
 
                      {motivoAbierto === mov.id && (
                        <div className="absolute z-20 left-0 top-7 min-w-[180px] max-w-xs bg-white border border-gray-200 rounded-xl shadow-lg p-3">
                          <div className="absolute -top-1.5 left-2 w-3 h-3 bg-white border-l border-t border-gray-200 rotate-45" />
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                              Motivo
                            </p>
                            <button
                              onClick={() => setMotivoAbierto(null)}
                              className="text-gray-300 hover:text-gray-500 transition-colors -mt-0.5"
                            >
                              <X size={12} />
                            </button>
                          </div>
                          <p className="text-xs text-gray-700 leading-relaxed whitespace-normal break-words">
                            {mov.motivo}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
 
                  {/* Si el traslado es de un evento, se indica cuál */}
                  {mov.evento && (
                    <div className="mt-1 inline-block px-2 py-0.5 bg-violet-50 text-violet-700 border border-violet-100 rounded-md text-[10px] font-semibold">
                      Evento: {mov.evento}
                    </div>
                  )}
                </td>
 
                {/* Solicitante */}
                <td className="p-4 text-gray-600 text-xs">{mov.solicitante || 'N/A'}</td>
 
                {/* Confirmó (responsable del movimiento) */}
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 shrink-0">
                      {mov.responsable?.substring(0, 2).toUpperCase()}
                    </div>
                    <span className="text-gray-700 text-xs font-medium capitalize">
                      {mov.responsable}
                    </span>
                  </div>
                </td>
 
                {/* Regreso / estado */}
                <td className="p-4">
                  {mov.devuelto ? (
                    <div className="flex items-center gap-1 text-green-600 text-xs font-semibold">
                      <CheckCircle2 size={13} />
                      Devuelto
                      <span className="text-gray-400 font-normal">por {mov.confirmado_por}</span>
                    </div>
                  ) : vencido(mov) ? (
                    <div className="flex items-center gap-1 text-red-600 text-xs font-semibold">
                      <AlertTriangle size={13} /> Vencido
                    </div>
                  ) : mov.fecha_retorno_programada ? (
                    <div className="text-amber-600 text-xs font-semibold">
                      Límite: {formatearDia(mov.fecha_retorno_programada)}
                    </div>
                  ) : (
                    <span className="text-gray-300 text-xs">Sin límite</span>
                  )}
                </td>
 
                {/* Acciones */}
                <td className="p-4 text-center">
                  {!mov.devuelto && puedeConfirmar && !mov.evento_id && (
                    <button
                      onClick={() => onConfirmarDevolucion(mov.id)}
                      className="px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-semibold hover:bg-green-100 transition-colors"
                    >
                      Confirmar devolución
                    </button>
                  )}
                  {/* Los traslados de un evento se devuelven desde la pantalla del evento */}
                  {!mov.devuelto && mov.evento_id && (
                    <span className="text-[10px] text-gray-400">Se devuelve desde Eventos</span>
                  )}
                </td>
 
              </tr>
            ))}
            {movimientosFiltrados.length === 0 && (
              <tr>
                <td colSpan="7" className="p-10 text-center text-gray-400 text-sm">
                  No se encontraron movimientos.
                  {hayFiltrosActivos && <span className="block mt-1 text-xs">Intenta ajustar los filtros de búsqueda.</span>}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
 
export default TablaMovimientos;