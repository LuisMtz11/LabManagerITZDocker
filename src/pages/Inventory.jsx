import React, { useState, useEffect, useCallback, useRef } from 'react';
import CONFIG from '../config';
import Swal from '../utils/alert';
import {
  Download, Plus, Edit, Trash2, Monitor, CheckCircle,
  Wrench, Ban, ChevronDown, ChevronUp, Search, FilterX, MapPin,
  FileText, Loader2, AlertTriangle, Clock, Upload, FileSpreadsheet,
} from 'lucide-react';

// Importación del Contexto de Autenticación
import { useAuth } from '../context/AuthContext';

// Importación de tus componentes personalizados
import StatsCards from '../components/equipos/equiposCards';
import InventoryFilters from '../components/equipos/filtros';
import ModalAgregarEquipo from '../components/equipos/agregarEquipo';
import ModalEditarEquipo from '../components/equipos/editarEquipo';
import ModalResultadoImportacion from '../components/equipos/ModalResultadoImportacion';
import CatalogoMarcasModelos from '../components/inventario/CatalogoMarcasModelos';
import PerifericosTab from '../components/inventario/PerifericosTab';
import { usePermissions } from '../hooks/usePermissions';

const PERIFERICOS_BASICOS = ['Monitor', 'Teclado', 'Mouse'];

const obtenerPerifericosFaltantes = (equipo) => {
  if (Array.isArray(equipo?.perifericos_faltantes)) return equipo.perifericos_faltantes;
  const asignados = new Set(
    (equipo?.perifericos || []).map(p => String(p.tipo || '').trim().toLowerCase())
  );
  return PERIFERICOS_BASICOS.filter(t => !asignados.has(t.toLowerCase()));
};

// Estilos de fila según el estado del traslado del equipo
const filaEstiloTraslado = (estado_traslado) => {
  if (estado_traslado === 'vencido') return 'bg-red-50 hover:bg-red-100/70';
  if (estado_traslado === 'pendiente') return 'bg-amber-50 hover:bg-amber-100/70';
  return 'hover:bg-slate-50/50';
};

// Badge pequeño que indica el estado de traslado, debajo del nombre del equipo
const BadgeTraslado = ({ equipo }) => {
  if (!equipo.estado_traslado) return null;

  const fechaLimite = equipo.fecha_retorno_programada
    ? new Date(equipo.fecha_retorno_programada).toLocaleDateString()
    : null;

  if (equipo.estado_traslado === 'vencido') {
    return (
      <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 w-max">
        <AlertTriangle size={10} />
        Plazo vencido{fechaLimite ? ` (${fechaLimite})` : ''}
      </span>
    );
  }

  return (
    <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 w-max">
      <Clock size={10} />
      Trasladado{fechaLimite ? ` · regresa ${fechaLimite}` : ', sin fecha límite'}
    </span>
  );
};

const Inventory = () => {
  // Consumimos el token y el usuario del Contexto
  const { token, user } = useAuth();
  
  const [equipos, setEquipos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Estados para Filtros
  const [busqueda, setBusqueda] = useState('');
  const [filtroMarca, setFiltroMarca] = useState('Todas');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [filtroArea, setFiltroArea] = useState('Todas');
  const [filtroUbi, setFiltroUbi] = useState('Todas');
  
  // Estados de UI
  const [filasExpandidas, setFilasExpandidas] = useState(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [equipoAEditar, setEquipoAEditar] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Paginación
  const ITEMS_POR_PAGINA = 20;
  const [paginaActual, setPaginaActual] = useState(1);
 
  const handleSuccess = () => {
    fetchEquipos();
  };
  const { can } = usePermissions();
  const [exportLoading, setExportLoading] = useState(false);
  const [plantillaLoading, setPlantillaLoading] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [resultadoImportacion, setResultadoImportacion] = useState(null);
  const fileInputRef = useRef(null);
  const [tab, setTab] = useState('equipos');

  const TABS = [
    { id: 'equipos',     label: 'Equipos' },
    { id: 'perifericos', label: 'Periféricos' },
    ...(can('verModuloCatalogos') ? [{ id: 'catalogos', label: 'Marcas y modelos' }] : []),
  ];

  const handleExportar = async (formato) => {
    setExportLoading(true);
    const token = localStorage.getItem('token');
    const params = new URLSearchParams({ tipo: 'inventario' });
    if (filtroEstado !== 'Todos') params.append('estado', filtroEstado);
    if (filtroArea !== 'Todas') {
      const eq = equipos.find(e => e.area_pertenencia === filtroArea);
      if (eq?.area_id) params.append('area_id', String(eq.area_id));
    }
    const endpoint = formato === 'pdf' ? 'generate' : 'excel';
    const ext      = formato === 'pdf' ? 'pdf' : 'xlsx';
    try {
      const res = await fetch(`${CONFIG.API_URL}/reportes/${endpoint}?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'Error al generar reporte', confirmButtonColor: '#2563eb' });
        return;
      }
      const blob = await res.blob();
      const a    = document.createElement('a');
      a.href     = URL.createObjectURL(blob);
      a.download = `inventario-${new Date().toISOString().slice(0, 10)}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setExportLoading(false);
    }
  };

  const handleDescargarPlantilla = async () => {
    setPlantillaLoading(true);
    const authToken = token || localStorage.getItem('token');
    try {
      const res = await fetch(`${CONFIG.API_URL}/equipos/plantilla`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'Error al descargar plantilla' });
        return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'plantilla_equipos.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión' });
    } finally {
      setPlantillaLoading(false);
    }
  };

  const handleImportarExcel = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;

    setImportLoading(true);
    const authToken = token || localStorage.getItem('token');
    const formData = new FormData();
    formData.append('archivo', archivo);

    try {
      const res = await fetch(`${CONFIG.API_URL}/equipos/importar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        Swal.fire({
          icon: 'error',
          title: 'Error al importar Excel',
          text: data.error || 'No se pudo procesar el archivo.',
        });
        return;
      }

      setResultadoImportacion(data);
      if (data.insertados > 0) {
        await fetchEquipos();
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión con el servidor' });
    } finally {
      setImportLoading(false);
    }
  };

  // Función para obtener equipos desde la API (EquiposM.obtenerTodos)
  const fetchEquipos = useCallback(async () => {
    if (!token) return; // Protección básica
    
    try {
      const response = await fetch(`${CONFIG.API_URL}/equipos`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setEquipos(data);
      } else if (response.status === 401) {
        setError("Sesión expirada");
      }
    } catch (err) {
      setError("Error de conexión con el servidor");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchEquipos();
  }, [fetchEquipos]);

  // Lógica de filtrado
  const normalizar = (s) => (s || '').toString().trim().toUpperCase();

  const marcasUnicas = ['Todas', ...new Set(equipos.map(e => e.marca).filter(Boolean))];
  const areasUnicas = ['Todas', ...new Set(equipos.map(e => e.area_pertenencia).filter(Boolean))];
  const ubisUnicas = ['Todas', ...new Set(equipos.map(e => e.area_actual).filter(Boolean))];

  // Resetear a página 1 cuando cambien los filtros
  useEffect(() => { setPaginaActual(1); }, [busqueda, filtroMarca, filtroEstado, filtroArea, filtroUbi]);

  const equiposFiltrados = equipos.filter(e => {
    const t = busqueda.toLowerCase();
    const cumpleBusqueda = busqueda === '' || 
      e.id_scomp?.toLowerCase().includes(t) || 
      e.no_serie?.toLowerCase().includes(t) || 
      e.no_inventario?.toLowerCase().includes(t);

    return cumpleBusqueda && 
      (filtroMarca === 'Todas' || normalizar(e.marca) === normalizar(filtroMarca)) &&
      (filtroEstado === 'Todos' || e.estado === filtroEstado) &&
      (filtroArea === 'Todas' || e.area_pertenencia === filtroArea) &&
      (filtroUbi === 'Todas' || e.area_actual === filtroUbi);
  });

  // Manejo de eliminación
  const handleEliminar = async (id_scomp) => {
    const res = await Swal.fire({
      title: '¿Eliminar equipo?',
      text: "Esta acción no se puede deshacer.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (res.isConfirmed) {
      try {
        const response = await fetch(`${CONFIG.API_URL}/equipos/${id_scomp}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
          setEquipos(prev => prev.filter(e => e.id_scomp !== id_scomp));
          Swal.fire({ icon: 'success', title: 'Eliminado', timer: 1500, showConfirmButton: false });
        } else {
          const data = await response.json();
          Swal.fire('Error', data.error || 'No se pudo eliminar', 'error');
        }
      } catch (err) {
        Swal.fire('Error', 'Error de conexión', 'error');
      }
    }
  };

  if (loading) return <div className="p-4 sm:p-8 text-center text-gray-500">Cargando LabControlITZ...</div>;

  return (
    <div className="p-3 sm:p-6 bg-slate-50 min-h-screen w-full font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 tracking-tight">Inventario General</h1>
          <p className="text-gray-500 text-sm mt-1">Control total de activos y ubicaciones físicas.</p>
        </div>
        {tab === 'equipos' && (
        <div className="flex flex-wrap items-center sm:justify-end gap-2 w-full sm:w-auto">
          {can('exportarInventario') && (
            <>
              <button
                onClick={() => handleExportar('excel')}
                disabled={exportLoading}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors text-gray-700 shadow-sm disabled:opacity-50"
              >
                {exportLoading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                Excel
              </button>
              <button
                onClick={() => handleExportar('pdf')}
                disabled={exportLoading}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors text-gray-700 shadow-sm disabled:opacity-50"
              >
                {exportLoading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                PDF
              </button>
            </>
          )}
          {can('crearEquipo') && (
            <>
              <button
                onClick={handleDescargarPlantilla}
                disabled={plantillaLoading}
                className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium hover:bg-gray-50 transition-colors text-gray-700 shadow-sm disabled:opacity-50"
              >
                {plantillaLoading ? <Loader2 size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />}
                Descargar plantilla Excel
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importLoading}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
              >
                {importLoading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                {importLoading ? 'Importando...' : 'Importar Excel'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportarExcel}
                className="hidden"
              />
              <button onClick={() => setIsModalOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-all shadow-md shadow-blue-100">
                <Plus size={16} /> Agregar Equipo
              </button>
            </>
          )}
        </div>)}
      </div>

      {/* barra de pestañas */}
      <div className="flex gap-1 border-b border-gray-200 mb-6 overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t.id
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* abre la pestaña Equipos */}
      {tab === 'equipos' && (
      <>
      <StatsCards equipos={equipos} />

      {/* Leyenda de colores de traslado */}
      <div className="flex flex-wrap items-center gap-4 mb-4 text-xs text-gray-500">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-300 inline-block" />
          Trasladado, pendiente de regreso
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-red-100 border border-red-300 inline-block" />
          Plazo de devolución vencido
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <InventoryFilters 
          busqueda={busqueda} setBusqueda={setBusqueda}
          filtroMarca={filtroMarca} setFiltroMarca={setFiltroMarca}
          filtroEstado={filtroEstado} setFiltroEstado={setFiltroEstado}
          filtroArea={filtroArea} setFiltroArea={setFiltroArea}
          filtroUbi={filtroUbi} setFiltroUbi={setFiltroUbi}
          marcas={marcasUnicas} areas={areasUnicas} ubis={ubisUnicas}
          reset={() => {
            setBusqueda(''); 
            setFiltroMarca('Todas'); 
            setFiltroEstado('Todos'); 
            setFiltroArea('Todas'); 
            setFiltroUbi('Todas');
          }}
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-400 font-bold border-b border-gray-100 uppercase text-[10px] tracking-widest">
              <tr>
                <th className="w-10 p-4"></th>
                <th className="p-4">SCOMP</th>
                <th className="p-4">Inventario</th>
                <th className="p-4">Equipo</th>
                <th className="p-4">Estado</th>
                <th className="p-4">Ubicación Actual</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {equiposFiltrados
                .slice((paginaActual - 1) * ITEMS_POR_PAGINA, paginaActual * ITEMS_POR_PAGINA)
                .map(equipo => (
                <React.Fragment key={equipo.id_scomp}>
                  <tr className={`transition-colors ${filaEstiloTraslado(equipo.estado_traslado)}`}>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => {
                          const next = new Set(filasExpandidas);
                          next.has(equipo.id_scomp) ? next.delete(equipo.id_scomp) : next.add(equipo.id_scomp);
                          setFilasExpandidas(next);
                        }} 
                        className="text-gray-400 hover:text-blue-600"
                      >
                        {filasExpandidas.has(equipo.id_scomp) ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}
                      </button>
                    </td>
                    <td className="p-4 font-bold text-gray-800">{equipo.id_scomp}</td>
                    <td className="p-4 text-gray-600">{equipo.no_inventario || 'N/A'}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-100 rounded-lg"><Monitor size={18}/></div>
                        <div>
                          <div className="font-bold text-gray-800">{equipo.marca}</div>
                          <div className="text-[11px] text-gray-400">{equipo.modelo}</div>
                          <BadgeTraslado equipo={equipo} />
                          {(() => {
                            const faltantes = obtenerPerifericosFaltantes(equipo);
                            const asignados = Array.isArray(equipo.perifericos) ? equipo.perifericos : [];
                            if (faltantes.length === 0) {
                              return (
                                <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 w-max">
                                  <CheckCircle size={10} />
                                  Periféricos completos ({asignados.length})
                                </span>
                              );
                            }
                            return (
                              <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 w-max">
                                <AlertTriangle size={10} />
                                Falta: {faltantes.join(', ')}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 w-max 
                        ${equipo.estado === 'Activo' ? 'bg-green-50 text-green-700 border-green-200' :
                          equipo.estado === 'En mantenimiento' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                          equipo.estado === 'En Evento' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          'bg-red-50 text-red-700 border-red-200'}`}>
                        {equipo.estado}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-slate-700">
                      {equipo.area_actual || equipo.ubicacion_externa || 'N/A'}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center gap-1">
                        {can('editarEquipo') && (
                          <button onClick={() => {setEquipoAEditar(equipo); setIsEditModalOpen(true);}} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Editar"><Edit size={18}/></button>
                        )}
                        {can('eliminarEquipo') && (
                          <button onClick={() => handleEliminar(equipo.id_scomp)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Eliminar"><Trash2 size={18}/></button>
                        )}
                      </div>
                    </td>
                  </tr>

                  {/* Detalle Expandido */}
                  {filasExpandidas.has(equipo.id_scomp) && (
                    <tr className={filaEstiloTraslado(equipo.estado_traslado)}>
                      <td colSpan="7" className="p-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <DetailCard label="No. Serie" value={equipo.no_serie} />
                          <DetailCard label="No. SEP" value={equipo.no_sep} />
                          <DetailCard label="Área de Origen" value={equipo.area_pertenencia} />
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                              Periféricos Asignados y Faltantes
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {PERIFERICOS_BASICOS.map((tipoBasico) => {
                                const asignado = (equipo.perifericos || []).find(
                                  p => String(p.tipo || '').toLowerCase() === tipoBasico.toLowerCase()
                                );
                                return asignado ? (
                                  <span
                                    key={tipoBasico}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-50 text-green-700 border border-green-200"
                                  >
                                    <CheckCircle size={11} /> {tipoBasico}
                                  </span>
                                ) : (
                                  <span
                                    key={tipoBasico}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-dashed border-amber-300"
                                  >
                                    <AlertTriangle size={11} /> Falta {tipoBasico}
                                  </span>
                                );
                              })}
                            </div>
                          </div>

                          {Array.isArray(equipo.perifericos) && equipo.perifericos.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {equipo.perifericos.map((perif) => (
                                <div
                                  key={perif.id}
                                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-gray-100 bg-slate-50/70"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-gray-800 truncate">
                                      {perif.tipo} · <span className="font-mono text-blue-700">{perif.codigo}</span>
                                    </div>
                                    <div className="text-[11px] text-gray-500 truncate">
                                      {[perif.marca, perif.modelo].filter(Boolean).join(' ') || 'Sin marca/modelo'}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                                      perif.estado === 'Activo'
                                        ? 'bg-green-50 text-green-700 border-green-200'
                                        : perif.estado === 'En mantenimiento'
                                          ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                                          : 'bg-red-50 text-red-700 border-red-200'
                                    }`}
                                  >
                                    {perif.estado}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-400">
                              Este equipo no tiene periféricos vinculados actualmente.
                            </p>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── Paginación ── */}
        {(() => {
          const totalPaginas = Math.ceil(equiposFiltrados.length / ITEMS_POR_PAGINA);
          if (totalPaginas <= 1) return null;

          const inicio = (paginaActual - 1) * ITEMS_POR_PAGINA + 1;
          const fin    = Math.min(paginaActual * ITEMS_POR_PAGINA, equiposFiltrados.length);

          const paginaInicio = Math.max(1, paginaActual - 2);
          const paginasFin   = Math.min(totalPaginas, paginaInicio + 4);
          const paginas      = Array.from({ length: paginasFin - paginaInicio + 1 }, (_, i) => paginaInicio + i);

          return (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/70">
              <span className="text-xs text-gray-500">
                Mostrando <strong>{inicio}–{fin}</strong> de <strong>{equiposFiltrados.length}</strong> equipos
              </span>
              <div className="flex flex-wrap items-center justify-center gap-1">
                <button
                  onClick={() => setPaginaActual(p => Math.max(1, p - 1))}
                  disabled={paginaActual === 1}
                  className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  ← Anterior
                </button>
                {paginas.map(p => (
                  <button
                    key={p}
                    onClick={() => setPaginaActual(p)}
                    className={`w-8 h-8 text-xs rounded-lg border transition-colors ${
                      p === paginaActual
                        ? 'bg-blue-600 text-white border-blue-600 font-bold'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))}
                  disabled={paginaActual === totalPaginas}
                  className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Siguiente →
                </button>
              </div>
            </div>
          );
        })()}
      </div>
      </>
      )}

      {/* las otras pestañas */}
      {tab === 'perifericos' && <PerifericosTab />}
      {tab === 'catalogos' && can('verModuloCatalogos') && <CatalogoMarcasModelos />}

      {/* Modales */}
      <ModalAgregarEquipo 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={fetchEquipos} 
      />
      <ModalEditarEquipo 
        isOpen={isEditModalOpen} 
        onClose={() => setIsEditModalOpen(false)} 
        equipo={equipoAEditar} 
        onSuccess={fetchEquipos} 
      />
      <ModalResultadoImportacion
        resultado={resultadoImportacion}
        onClose={() => setResultadoImportacion(null)}
      />
    </div>
  );
};

// Componente auxiliar para limpieza visual
const DetailCard = ({ label, value }) => (
  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{label}</p>
    <p className="font-semibold text-gray-700">{value || 'N/A'}</p>
  </div>
);

export default Inventory;