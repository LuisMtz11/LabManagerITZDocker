import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarDays, Plus, CheckCircle2, Clock, ChevronDown, ChevronUp,
  X, RefreshCw, Shield, Wrench,
} from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';
import { usePermissions } from '../../hooks/usePermissions';

const SEMESTRES = ['ENERO-JUNIO', 'AGOSTO-DICIEMBRE'];
const TIPOS     = ['Preventivo', 'Correctivo', 'Software'];
const AÑO_ACTUAL = new Date().getFullYear();
const AÑOS = [AÑO_ACTUAL - 1, AÑO_ACTUAL, AÑO_ACTUAL + 1];

/* ── helpers ── */
const fmtFecha = (d) =>
  d ? new Date(d).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const diasRestantes = (fechaInicio) => {
  const hoy   = new Date(); hoy.setHours(0, 0, 0, 0);
  const inicio = new Date(fechaInicio); inicio.setHours(0, 0, 0, 0);
  return Math.round((inicio - hoy) / (1000 * 60 * 60 * 24));
};

const urgenciaBadge = (programa) => {
  if (programa.estado === 'Completado') return null;
  const dias = diasRestantes(programa.fecha_inicio);
  if (dias < 0)  return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">Fuera de rango</span>;
  if (dias === 0) return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 animate-pulse">¡HOY!</span>;
  if (dias === 1) return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">Mañana</span>;
  if (dias <= 3)  return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700">En {dias} días</span>;
  if (dias <= 5)  return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">En {dias} días</span>;
  return null;
};

const TIPO_ICON = { Preventivo: Shield, Correctivo: Wrench, Software: CalendarDays };
const TIPO_COLOR = {
  Preventivo: 'bg-blue-50 text-blue-600 border-blue-200',
  Correctivo: 'bg-red-50 text-red-600 border-red-200',
  Software:   'bg-yellow-50 text-yellow-600 border-yellow-200',
};

/* ═══════════════════════════════════════════
   Componente principal
═══════════════════════════════════════════ */
const ProgramaPreventivo = () => {
  const { isAdmin } = usePermissions();

  const [programas, setProgramas]             = useState([]);
  const [cargando, setCargando]               = useState(false);
  const [areas, setAreas]                     = useState([]);

  /* filtros */
  const [filtroAnio, setFiltroAnio]           = useState(AÑO_ACTUAL);
  const [filtroSemestre, setFiltroSemestre]   = useState('');
  const [filtroArea, setFiltroArea]           = useState('');
  const [filtroEstado, setFiltroEstado]       = useState('');

  /* panel de creación */
  const [mostrarForm, setMostrarForm]         = useState(false);
  const [expandidos, setExpandidos]           = useState(new Set());

  /* form nuevo programa */
  const [form, setForm] = useState({
    servicio: '', tipo: 'Preventivo', area_id: '', semestre: 'ENERO-JUNIO',
    anio: AÑO_ACTUAL, fecha_inicio: '', fecha_fin: '',
  });
  const [guardando, setGuardando]             = useState(false);

  /* modal completar */
  const [programaCompletar, setProgramaCompletar] = useState(null);
  const [formCompletar, setFormCompletar]     = useState({ acciones: '' });
  const [completando, setCompletando]         = useState(false);

  /* ── cargar áreas ── */
  useEffect(() => {
    const load = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${CONFIG.API_URL}/areas`, { headers: { Authorization: `Bearer ${token}` } });
        setAreas(await res.json());
      } catch { /* silent */ }
    };
    load();
  }, []);

  /* ── cargar programas ── */
  const cargarProgramas = useCallback(async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      if (filtroAnio)     params.set('anio', filtroAnio);
      if (filtroSemestre) params.set('semestre', filtroSemestre);
      if (filtroArea)     params.set('area_id', filtroArea);
      if (filtroEstado)   params.set('estado', filtroEstado);

      const res = await fetch(`${CONFIG.API_URL}/programa-mantenimiento?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setProgramas(Array.isArray(data) ? data : []);
    } catch {
      setProgramas([]);
    } finally {
      setCargando(false);
    }
  }, [filtroAnio, filtroSemestre, filtroArea, filtroEstado]);

  useEffect(() => { cargarProgramas(); }, [cargarProgramas]);

  /* ── toggle expand ── */
  const toggleExpand = (id) => {
    setExpandidos(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  /* ── crear programa ── */
  const handleCrear = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${CONFIG.API_URL}/programa-mantenimiento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        Swal.fire('Creado', 'Programa registrado correctamente', 'success');
        setMostrarForm(false);
        setForm({ servicio: '', tipo: 'Preventivo', area_id: '', semestre: 'ENERO-JUNIO', anio: AÑO_ACTUAL, fecha_inicio: '', fecha_fin: '' });
        cargarProgramas();
      } else {
        Swal.fire('Error', data.error || 'No se pudo crear el programa', 'error');
      }
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setGuardando(false);
    }
  };

  /* ── completar programa ── */
  const handleCompletar = async (e) => {
    e.preventDefault();
    if (!programaCompletar) return;
    setCompletando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${CONFIG.API_URL}/programa-mantenimiento/${programaCompletar.id}/completar`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formCompletar),
      });
      const data = await res.json();
      if (res.ok) {
        Swal.fire(
          '¡Completado!',
          `Se generaron ${data.registros_creados} registros de mantenimiento para los equipos del área.`,
          'success'
        );
        setProgramaCompletar(null);
        setFormCompletar({ acciones: '' });
        cargarProgramas();
      } else {
        Swal.fire('Error', data.error || 'No se pudo completar', 'error');
      }
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setCompletando(false);
    }
  };

  /* ── render ── */
  return (
    <div className="space-y-6">

      {/* Modal completar programa */}
      {programaCompletar && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="font-bold text-gray-800">Confirmar mantenimiento completado</h3>
                <p className="text-xs text-gray-500 mt-0.5">{programaCompletar.servicio}</p>
              </div>
              <button onClick={() => setProgramaCompletar(null)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCompletar} className="p-6 space-y-4">
              <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
                Se creará un registro de mantenimiento <strong>Resuelto</strong> para cada equipo del área <strong>{programaCompletar.area_nombre}</strong>.
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Acciones realizadas (opcional)</label>
                <textarea
                  value={formCompletar.acciones}
                  onChange={e => setFormCompletar(p => ({ ...p, acciones: e.target.value }))}
                  rows={3}
                  placeholder={`Mantenimiento programado: ${programaCompletar.servicio}`}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setProgramaCompletar(null)}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">
                  Cancelar
                </button>
                <button type="submit" disabled={completando}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50">
                  {completando ? 'Procesando...' : 'Confirmar completado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Barra superior */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-800">Programa de Mantenimiento Preventivo</h2>
          <p className="text-xs text-gray-500 mt-0.5">Referencia a la norma ISO 9001:2015 7.1.3, 7.1.4</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={cargarProgramas}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Actualizar">
            <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} />
          </button>
          {isAdmin && (
            <button
              onClick={() => setMostrarForm(v => !v)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              <Plus size={15} /> Nuevo Programa
            </button>
          )}
        </div>
      </div>

      {/* Form creación */}
      {mostrarForm && isAdmin && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-gray-800">Registrar nuevo programa</h3>
            <button onClick={() => setMostrarForm(false)} className="text-gray-400 hover:text-gray-600">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleCrear} className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Servicio / Descripción</label>
              <input
                value={form.servicio}
                onChange={e => setForm(p => ({ ...p, servicio: e.target.value }))}
                required
                placeholder="Ej: Revisión de funcionamiento y limpieza interior del equipo de cómputo"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Tipo</label>
              <select value={form.tipo} onChange={e => setForm(p => ({ ...p, tipo: e.target.value }))} required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Área</label>
              <select value={form.area_id} onChange={e => setForm(p => ({ ...p, area_id: e.target.value }))} required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                <option value="">Selecciona un área</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Semestre</label>
              <select value={form.semestre} onChange={e => setForm(p => ({ ...p, semestre: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                {SEMESTRES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Año</label>
              <select value={form.anio} onChange={e => setForm(p => ({ ...p, anio: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                {AÑOS.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Fecha inicio</label>
              <input type="date" value={form.fecha_inicio}
                onChange={e => setForm(p => ({ ...p, fecha_inicio: e.target.value }))} required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Fecha fin</label>
              <input type="date" value={form.fecha_fin}
                onChange={e => setForm(p => ({ ...p, fecha_fin: e.target.value }))} required
                min={form.fecha_inicio}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="md:col-span-2 flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setMostrarForm(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">
                Cancelar
              </button>
              <button type="submit" disabled={guardando}
                className="px-6 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                {guardando ? 'Guardando...' : 'Registrar Programa'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-wrap gap-3 items-center">
        <select value={filtroAnio} onChange={e => setFiltroAnio(e.target.value)}
          className="text-sm px-3 py-1.5 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500">
          <option value="">Todos los años</option>
          {AÑOS.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={filtroSemestre} onChange={e => setFiltroSemestre(e.target.value)}
          className="text-sm px-3 py-1.5 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500">
          <option value="">Todos los semestres</option>
          {SEMESTRES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filtroArea} onChange={e => setFiltroArea(e.target.value)}
          className="text-sm px-3 py-1.5 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500">
          <option value="">Todas las áreas</option>
          {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="text-sm px-3 py-1.5 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500">
          <option value="">Todos los estados</option>
          <option value="Pendiente">Pendiente</option>
          <option value="Completado">Completado</option>
        </select>
        <span className="text-xs text-gray-400 ml-auto">{programas.length} programa{programas.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Lista de programas */}
      {cargando ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <RefreshCw size={24} className="mx-auto text-blue-400 animate-spin mb-2" />
          <p className="text-sm text-gray-400">Cargando programas...</p>
        </div>
      ) : programas.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <CalendarDays size={40} className="mx-auto text-gray-200 mb-3" />
          <p className="text-sm text-gray-400">No hay programas registrados</p>
          {isAdmin && <p className="text-xs text-gray-300 mt-1">Usa "Nuevo Programa" para crear el primero</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {programas.map(prog => {
            const expandido = expandidos.has(prog.id);
            const TipoIcon  = TIPO_ICON[prog.tipo] || CalendarDays;
            const isCompletado = prog.estado === 'Completado';

            return (
              <div key={prog.id} className={`bg-white rounded-xl border transition-all ${
                expandido ? 'border-gray-200 shadow-sm' : 'border-transparent hover:border-gray-200'
              }`}>
                <div
                  className="p-4 flex items-start gap-4 cursor-pointer"
                  onClick={() => toggleExpand(prog.id)}
                >
                  {/* Icono tipo */}
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${TIPO_COLOR[prog.tipo] || 'bg-gray-50 text-gray-500 border-gray-200'}`}>
                    <TipoIcon size={18} />
                  </div>

                  {/* Contenido */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 line-clamp-1">{prog.servicio}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TIPO_COLOR[prog.tipo] || 'bg-gray-50 text-gray-500 border-gray-200'}`}>
                            {prog.tipo}
                          </span>
                          <span className="text-[10px] text-gray-400">{prog.area_nombre}</span>
                          {prog.semestre && <span className="text-[10px] text-gray-400">{prog.semestre} {prog.anio}</span>}
                          {urgenciaBadge(prog)}
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                            isCompletado ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
                          }`}>
                            {isCompletado ? <CheckCircle2 size={9} /> : <Clock size={9} />}
                            {prog.estado}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <p className="text-xs font-semibold text-gray-700">{fmtFecha(prog.fecha_inicio)}</p>
                          <p className="text-[10px] text-gray-400">al {fmtFecha(prog.fecha_fin)}</p>
                        </div>
                        <span className="text-gray-300">{expandido ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Detalle expandido */}
                {expandido && (
                  <div className="px-4 pb-4 border-t border-gray-100 pt-3 flex items-center justify-between gap-4">
                    <p className="text-xs text-gray-500">
                      Creado por: <span className="font-medium">{prog.creado_por_nombre || '—'}</span>
                    </p>
                    {isAdmin && !isCompletado && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setProgramaCompletar(prog); }}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors"
                      >
                        <CheckCircle2 size={14} /> Confirmar completado
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProgramaPreventivo;
