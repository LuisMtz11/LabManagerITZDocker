import React, { useState, useEffect, useCallback } from 'react';
import CONFIG from '../config';
import Swal from '../utils/alert';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermissions';
import { imprimirReporte, formatearCelda } from '../utils/imprimirReporte';
import {
  Download, Search, Loader2, Printer,
  Package, ArrowLeftRight, Wrench, Filter,
  AlertCircle, CheckCircle2, Table,
} from 'lucide-react';

/* ══════════════════════════════════════════════════
   Config de tipos de reporte
   ══════════════════════════════════════════════════ */
const TIPOS_REPORTE = [
  {
    key:      'inventario',
    label:    'Inventario',
    desc:     'Estado actual de todos los equipos registrados en el sistema.',
    icon:     Package,
    color:    'blue',
    filtros:  ['estado', 'area'],
  },
  {
    key:      'movimientos',
    label:    'Movimientos',
    desc:     'Bitácora completa de traslados entre laboratorios.',
    icon:     ArrowLeftRight,
    color:    'violet',
    filtros:  ['fechas'],
  },
  {
    key:      'mantenimiento',
    label:    'Mantenimiento',
    desc:     'Historial de reparaciones y servicios por equipo.',
    icon:     Wrench,
    color:    'amber',
    filtros:  ['fechas', 'estado_mant'],
  },
];
 
// equipos.estado
const ESTADOS_EQUIPO = ['Activo', 'En mantenimiento', 'En Evento', 'Inactivo', 'Extraviado', 'Baja'];
// mantenimiento.estado
const ESTADOS_MANT   = ['Pendiente', 'En proceso', 'Resuelto', 'Cancelado', 'Baja'];
 
const COLOR = {
  blue:   { card: 'border-blue-200   bg-blue-50',   icon: 'bg-blue-100  text-blue-600',   badge: 'bg-blue-600' },
  violet: { card: 'border-violet-200 bg-violet-50', icon: 'bg-violet-100 text-violet-600', badge: 'bg-violet-600' },
  amber:  { card: 'border-amber-200  bg-amber-50',  icon: 'bg-amber-100  text-amber-600',  badge: 'bg-amber-500' },
};
 
const selectCls = 'px-3 py-2 border border-gray-200 rounded-lg text-xs bg-gray-50 focus:bg-white focus:border-blue-400 outline-none transition-all';
const labelCls  = 'text-[10px] font-bold text-gray-400 uppercase tracking-widest';
 
/* ══════════════════════════════════════════════════
   Sub-componentes
   ══════════════════════════════════════════════════ */
 
/** Selector de tipo de reporte */
const TipoSelector = ({ selected, onSelect }) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
    {TIPOS_REPORTE.map(tipo => {
      const Icon   = tipo.icon;
      const colors = COLOR[tipo.color];
      const active = selected === tipo.key;
      return (
        <button
          key={tipo.key}
          onClick={() => onSelect(tipo.key)}
          className={`text-left p-5 rounded-xl border-2 transition-all
            ${active
              ? `${colors.card} border-current shadow-sm`
              : 'bg-white border-gray-100 hover:border-gray-200 hover:shadow-sm'}`}
        >
          <div className={`inline-flex p-2.5 rounded-xl mb-3 ${active ? colors.icon : 'bg-gray-100 text-gray-400'}`}>
            <Icon size={20} />
          </div>
          <div>
            <p className={`text-sm font-bold mb-0.5 ${active ? 'text-gray-800' : 'text-gray-600'}`}>{tipo.label}</p>
            <p className="text-[11px] text-gray-400 leading-relaxed">{tipo.desc}</p>
          </div>
          {active && (
            <div className={`mt-3 flex items-center gap-1 text-[10px] font-bold text-white ${colors.badge} rounded-full px-2 py-0.5 w-max`}>
              <CheckCircle2 size={9} /> Seleccionado
            </div>
          )}
        </button>
      );
    })}
  </div>
);
 
/** Panel de filtros */
const FiltrosPanel = ({ tipoKey, filtros, setFiltros, areas }) => {
  const tipo = TIPOS_REPORTE.find(t => t.key === tipoKey);
  if (!tipo) return null;

  const handleChange = (key, val) => {
    setFiltros(f => {
      const nuevosFiltros = { ...f, [key]: val };

      // VALIDACIÓN LÓGICA: Si la fecha de inicio es mayor que la fecha fin, borramos la fecha fin
      if (key === 'fecha_inicio' && nuevosFiltros.fecha_fin && val > nuevosFiltros.fecha_fin) {
        nuevosFiltros.fecha_fin = ''; 
      }
      // VALIDACIÓN LÓGICA: Si la fecha fin es menor que la fecha inicio, borramos la fecha inicio
      if (key === 'fecha_fin' && nuevosFiltros.fecha_inicio && val < nuevosFiltros.fecha_inicio) {
        nuevosFiltros.fecha_inicio = '';
      }

      return nuevosFiltros;
    });
  };
  const { rol } = usePermissions();
 if (rol === 'auxiliar') return <Navigate to="/" replace />;
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <Filter size={14} className="text-gray-400" />
        <p className="text-xs font-bold text-gray-600 uppercase tracking-widest">Filtros</p>
      </div>

      <div className="flex flex-wrap gap-4">
        {/* Rango de fechas */}
        {tipo.filtros.includes('fechas') && (
          <>
            <div className="flex flex-col gap-1.5 min-w-[160px]">
              <label className={labelCls}>Desde</label>
              <input
                type="date" 
                value={filtros.fecha_inicio || ''}
                max={filtros.fecha_fin || ''} /* Bloquea seleccionar una fecha mayor a la fecha fin */
                onChange={e => handleChange('fecha_inicio', e.target.value)}
                className={selectCls}
              />
            </div>
            <div className="flex flex-col gap-1.5 min-w-[160px]">
              <label className={labelCls}>Hasta</label>
              <input
                type="date" 
                value={filtros.fecha_fin || ''}
                min={filtros.fecha_inicio || ''} /* Bloquea seleccionar una fecha menor a la fecha de inicio */
                onChange={e => handleChange('fecha_fin', e.target.value)}
                className={selectCls}
              />
            </div>
          </>
        )}

        {/* Estado del equipo (inventario) */}
        {tipo.filtros.includes('estado') && (
          <div className="flex flex-col gap-1.5 min-w-[160px]">
            <label className={labelCls}>Estado del equipo</label>
            <select
              value={filtros.estado || ''}
              onChange={e => handleChange('estado', e.target.value)}
              className={selectCls}
            >
              <option value="">Todos</option>
              {ESTADOS_EQUIPO.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        )}

        {/* Área (inventario) */}
        {tipo.filtros.includes('area') && (
          <div className="flex flex-col gap-1.5 min-w-[160px]">
            <label className={labelCls}>Área</label>
            <select
              value={filtros.area_id || ''}
              onChange={e => handleChange('area_id', e.target.value)}
              className={selectCls}
            >
              <option value="">Todas</option>
              {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </div>
        )}

        {/* Estado del mantenimiento */}
        {tipo.filtros.includes('estado_mant') && (
          <div className="flex flex-col gap-1.5 min-w-[160px]">
            <label className={labelCls}>Estado del mantenimiento</label>
            <select
              value={filtros.estado || ''}
              onChange={e => handleChange('estado', e.target.value)}
              className={selectCls}
            >
              <option value="">Todos</option>
              {ESTADOS_MANT.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        )}

        {/* Limpiar */}
        <div className="flex flex-col gap-1.5 justify-end">
          <button
            onClick={() => setFiltros({})}
            className="px-3 py-2 text-xs text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Limpiar filtros
          </button>
        </div>
      </div>
    </div>
  );
};
 
/** Tabla de previsualización */
const PreviewTable = ({ data, loading }) => {
  if (loading) return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-16 text-center">
      <Loader2 size={24} className="mx-auto text-blue-500 animate-spin mb-3" />
      <p className="text-sm text-gray-400">Cargando datos…</p>
    </div>
  );
 
  if (!data) return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-16 text-center">
      <Table size={36} className="mx-auto text-gray-200 mb-3" />
      <p className="text-sm text-gray-400 font-medium">Vista previa del reporte</p>
      <p className="text-xs text-gray-300 mt-1">Selecciona un tipo y presiona "Previsualizar"</p>
    </div>
  );
 
  if (data.rows.length === 0) return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-16 text-center">
      <AlertCircle size={32} className="mx-auto text-amber-300 mb-3" />
      <p className="text-sm text-gray-500 font-medium">Sin datos</p>
      <p className="text-xs text-gray-400 mt-1">No hay registros con los filtros seleccionados.</p>
    </div>
  );
 
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Header de la tabla */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-gray-800">{data.title}</h3>
          <p className="text-[11px] text-gray-400 mt-0.5">{data.total} registro{data.total !== 1 ? 's' : ''} encontrados</p>
        </div>
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-gray-50 border border-gray-200 px-3 py-1 rounded-full">
          Vista previa — máx. 50 filas
        </span>
      </div>
 
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] tracking-widest border-b border-gray-100">
            <tr>
              {data.headers.map(h => (
                <th key={h} className="p-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {data.rows.slice(0, 50).map((row, idx) => (
              <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                {data.headers.map(h => (
                  <td key={h} className="p-3 text-gray-600 max-w-[200px] truncate">
                    {formatearCelda(row[h]) ?? <span className="text-gray-300">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
 
      {data.rows.length > 50 && (
        <div className="px-5 py-3 bg-amber-50 border-t border-amber-100 text-center">
          <p className="text-xs text-amber-700">
            Se muestran las primeras 50 filas. El PDF, el Excel y la impresión incluyen los {data.total} registros completos.
          </p>
        </div>
      )}
    </div>
  );
};
 
/* ══════════════════════════════════════════════════
   Página principal: Reports
   ══════════════════════════════════════════════════ */
export default function Reports() {
  const [tipoSelec,     setTipoSelec]    = useState('inventario');
  const [filtros,       setFiltros]      = useState({});
  const [areas,         setAreas]        = useState([]);
  const [previewData,   setPreviewData]  = useState(null);
  const [loadingPrev,   setLoadingPrev]  = useState(false);
  const [loadingPrint,  setLoadingPrint] = useState(false);
  const [loadingPDF,    setLoadingPDF]   = useState(false);
  const [loadingXLSX,   setLoadingXLSX]  = useState(false);
 
  /* ── Áreas para el filtro ── */
  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem('token');
        const res   = await fetch(`${CONFIG.API_URL}/areas`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        setAreas(Array.isArray(data) ? data : []);
      } catch {
        setAreas([]);
      }
    })();
  }, []);
 
  /* ── Construir query string ── */
  const buildQuery = useCallback(() => {
    const params = new URLSearchParams({ tipo: tipoSelec });
    if (filtros.fecha_inicio) params.append('fecha_inicio', filtros.fecha_inicio);
    if (filtros.fecha_fin)    params.append('fecha_fin',    filtros.fecha_fin);
    if (filtros.estado)       params.append('estado',       filtros.estado);
    if (filtros.area_id)      params.append('area_id',      filtros.area_id);
    return params.toString();
  }, [tipoSelec, filtros]);
 
  /* ── Parámetros legibles para el encabezado impreso ── */
  const buildParams = () => {
    const fecha = (f) => new Date(`${f}T00:00:00`).toLocaleDateString('es-MX');
    const p = [];
    if (filtros.fecha_inicio) p.push(`Desde: ${fecha(filtros.fecha_inicio)}`);
    if (filtros.fecha_fin)    p.push(`Hasta: ${fecha(filtros.fecha_fin)}`);
    if (filtros.estado)       p.push(`Estado: ${filtros.estado}`);
    if (filtros.area_id) {
      const area = areas.find(a => String(a.id) === String(filtros.area_id));
      p.push(`Área: ${area ? area.nombre : filtros.area_id}`);
    }
    return p;
  };
 
  /* ── Pedir los datos del reporte al servidor ── */
  const fetchPreview = async () => {
    const token = localStorage.getItem('token');
    const res   = await fetch(`${CONFIG.API_URL}/reportes/preview?${buildQuery()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    return { ok: res.ok, data };
  };
 
  /* ── Previsualizar ── */
  const handlePreview = async () => {
    setLoadingPrev(true);
    try {
      const { ok, data } = await fetchPreview();
      if (ok) {
        setPreviewData(data);
      } else {
        Swal.fire({ icon: 'warning', title: 'Sin datos', text: data.error || 'No hay registros.', confirmButtonColor: '#2563eb' });
        setPreviewData(null);
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setLoadingPrev(false);
    }
  };
 
  /* ── Imprimir ── */
  const handleImprimir = async () => {
    // La ventana se abre en el clic: si se abriera después del fetch, el navegador la bloquearía
    const ventana = window.open('', '_blank', 'width=1000,height=700');
    if (!ventana) {
      Swal.fire({ icon: 'warning', title: 'Ventana bloqueada', text: 'Permite las ventanas emergentes para imprimir el reporte.', confirmButtonColor: '#2563eb' });
      return;
    }
    ventana.document.write('<p style="font-family:Arial,sans-serif;padding:24px;color:#475569">Generando reporte…</p>');
 
    setLoadingPrint(true);
    try {
      const { ok, data } = await fetchPreview();
      if (!ok) {
        ventana.close();
        Swal.fire({ icon: 'warning', title: 'Sin datos', text: data.error || 'No hay registros.', confirmButtonColor: '#2563eb' });
        return;
      }
      setPreviewData(data);
 
      const tipo = TIPOS_REPORTE.find(t => t.key === tipoSelec);
      imprimirReporte({
        title:    data.title,
        subtitle: tipo?.desc || '',
        params:   buildParams(),
        headers:  data.headers,
        rows:     data.rows,
      }, ventana);
    } catch {
      ventana.close();
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setLoadingPrint(false);
    }
  };
 
  /* ── Descargar Excel ── */
  const handleDownloadExcel = async () => {
    setLoadingXLSX(true);
    try {
      const token = localStorage.getItem('token');
      const res   = await fetch(`${CONFIG.API_URL}/reportes/excel?${buildQuery()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
 
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        Swal.fire({ icon: 'error', title: 'Error', text: data.error || 'No se pudo generar el Excel.', confirmButtonColor: '#2563eb' });
        return;
      }
 
      const blob  = await res.blob();
      const url   = URL.createObjectURL(blob);
      const a     = document.createElement('a');
      a.href      = url;
      a.download  = `${tipoSelec}-${new Date().toLocaleDateString('en-CA')}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
 
      Swal.fire({ icon: 'success', title: '¡Excel descargado!', timer: 2000, showConfirmButton: false });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setLoadingXLSX(false);
    }
  };
 
  /* ── Descargar PDF ── */
  const handleDownloadPDF = async () => {
    setLoadingPDF(true);
    try {
      const token = localStorage.getItem('token');
      const res   = await fetch(`${CONFIG.API_URL}/reportes/generate?${buildQuery()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
 
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        Swal.fire({ icon: 'error', title: 'Error', text: data.error || 'No se pudo generar el PDF.', confirmButtonColor: '#2563eb' });
        return;
      }
 
      // Descargar el blob como archivo
      const blob     = await res.blob();
      const url      = URL.createObjectURL(blob);
      const a        = document.createElement('a');
      a.href         = url;
      a.download     = `${tipoSelec}-${new Date().toLocaleDateString('en-CA')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
 
      Swal.fire({
        icon: 'success', title: '¡PDF descargado!',
        text: `Reporte de ${tipoSelec} generado correctamente.`,
        timer: 2000, showConfirmButton: false,
      });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setLoadingPDF(false);
    }
  };
 
  /* ── Cambiar tipo limpia la previsualización ── */
  const handleTipoChange = (key) => {
    setTipoSelec(key);
    setFiltros({});
    setPreviewData(null);
  };
 
  /* ── render ── */
  return (
    <div className="p-3 sm:p-6 bg-slate-50 min-h-screen w-full font-sans">
 
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 sm:mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-6 bg-blue-600 rounded-full" />
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Generación de Reportes</h1>
          </div>
          <p className="text-gray-400 text-sm ml-3">
            Configura los parámetros, previsualiza, imprime o exporta a PDF y Excel.
          </p>
        </div>
 
        {/* Botones de acción */}
        <div className="flex flex-wrap gap-2 sm:gap-3 w-full lg:w-auto">
          <button
            onClick={handlePreview}
            disabled={loadingPrev}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 shadow-sm transition-all disabled:opacity-50"
          >
            {loadingPrev
              ? <><Loader2 size={14} className="animate-spin" /> Cargando…</>
              : <><Search size={14} /> Previsualizar</>
            }
          </button>
          <button
            onClick={handleImprimir}
            disabled={loadingPrint}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 shadow-sm transition-all disabled:opacity-50"
          >
            {loadingPrint
              ? <><Loader2 size={14} className="animate-spin" /> Preparando…</>
              : <><Printer size={14} /> Imprimir</>
            }
          </button>
          <button
            onClick={handleDownloadExcel}
            disabled={loadingXLSX}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 shadow-md shadow-emerald-100 transition-all disabled:opacity-50"
          >
            {loadingXLSX
              ? <><Loader2 size={14} className="animate-spin" /> Generando…</>
              : <><Download size={14} /> Excel</>
            }
          </button>
          <button
            onClick={handleDownloadPDF}
            disabled={loadingPDF}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 shadow-md shadow-blue-100 transition-all disabled:opacity-50"
          >
            {loadingPDF
              ? <><Loader2 size={14} className="animate-spin" /> Generando…</>
              : <><Download size={14} /> PDF</>
            }
          </button>
        </div>
      </div>
 
      {/* Selector de tipo */}
      <TipoSelector selected={tipoSelec} onSelect={handleTipoChange} />
 
      {/* Filtros */}
      <FiltrosPanel tipoKey={tipoSelec} filtros={filtros} setFiltros={setFiltros} areas={areas} />
 
      {/* Preview */}
      <PreviewTable data={previewData} loading={loadingPrev} />
    </div>
  );
}
 