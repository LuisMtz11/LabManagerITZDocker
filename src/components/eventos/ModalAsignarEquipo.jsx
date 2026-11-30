import React, { useState, useEffect, useMemo } from 'react';
import Swal from '../../utils/alert';
import { X, Loader2, Monitor } from 'lucide-react';
import { authFetch } from './eventosApi';
import { inputCls, labelCls } from './eventosConstantes';
 
const FORM_VACIO = {
  destino_tipo: 'interno',
  destino_area: '', destino_externo: '', destino_especifico: '',
};
 
// Estados que ya no cuentan como equipo del laboratorio
const ESTADOS_FUERA_INVENTARIO = ['Baja', 'Extraviado'];
 
const aviso = (title) => Swal.fire({ icon: 'warning', title, confirmButtonColor: '#2563eb' });
 
// Un equipo está disponible si está Activo y no tiene mantenimiento abierto ni traslado pendiente.
// Un equipo ya asignado a un evento queda "En Evento" y con traslado pendiente, así que tampoco cuenta.
const estaDisponible = (eq) =>
  eq.estado === 'Activo' && !eq.mantenimiento_abierto && !eq.movimiento_pendiente_id;
 
const plural = (n, singular, pluralTxt) => (n === 1 ? singular : pluralTxt);
 
// Modal: asignar equipos a un evento. Se elige el laboratorio de origen y se marcan los equipos.
// Solo se ofrecen equipos disponibles. El origen de cada equipo lo toma el servidor de su ubicación real.
//   solicitados / asignados: solo informativos (cuántos pidió el evento y cuántos lleva)
export default function ModalAsignarEquipo({ isOpen, onClose, onSuccess, eventoId, solicitados, asignados = 0 }) {
  const [equipos,    setEquipos]    = useState([]);
  const [areas,      setAreas]      = useState([]);
  const [areaOrigen, setAreaOrigen] = useState('');
  const [seleccion,  setSeleccion]  = useState([]); // id_scomp de los equipos marcados
  const [fetching,   setFetching]   = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [form,       setForm]       = useState(FORM_VACIO);
 
  useEffect(() => {
    if (!isOpen) return;
    setAreaOrigen('');
    setSeleccion([]);
    setForm(FORM_VACIO);
    setFetching(true);
    // Se piden todos los equipos (no solo los activos) para poder decir cuántos no están disponibles
    Promise.all([
      authFetch('/equipos').then(r => r.json()),
      authFetch('/areas').then(r => r.json()),
    ]).then(([eqs, ars]) => {
      setEquipos(Array.isArray(eqs) ? eqs : []);
      setAreas(Array.isArray(ars) ? ars : []);
    }).catch(console.error).finally(() => setFetching(false));
  }, [isOpen]);
 
  // Equipos que están en algún laboratorio (sin los dados de baja o extraviados)
  const enLaboratorios = useMemo(
    () => equipos.filter(eq => eq.ubi_id && !ESTADOS_FUERA_INVENTARIO.includes(eq.estado)),
    [equipos]
  );
 
  // Laboratorios con al menos un equipo disponible, con sus conteos
  const areasConDisponibles = useMemo(() => {
    const total = {};
    const disponibles = {};
    enLaboratorios.forEach(eq => {
      total[eq.ubi_id] = (total[eq.ubi_id] || 0) + 1;
      if (estaDisponible(eq)) disponibles[eq.ubi_id] = (disponibles[eq.ubi_id] || 0) + 1;
    });
    return areas
      .filter(a => disponibles[a.id])
      .map(a => ({ ...a, total: total[a.id], disponibles: disponibles[a.id] }));
  }, [enLaboratorios, areas]);
 
  const totalDisponibles = enLaboratorios.filter(estaDisponible).length;
 
  // Equipos disponibles del laboratorio elegido (los no disponibles ni se muestran)
  const equiposArea = useMemo(
    () => enLaboratorios.filter(eq => String(eq.ubi_id) === String(areaOrigen) && estaDisponible(eq)),
    [enLaboratorios, areaOrigen]
  );
  const totalEnArea = enLaboratorios.filter(eq => String(eq.ubi_id) === String(areaOrigen)).length;
  const noDisponiblesEnArea = totalEnArea - equiposArea.length;
 
  const todosMarcados = equiposArea.length > 0 && equiposArea.every(eq => seleccion.includes(eq.id_scomp));
 
  const alternar = (id) =>
    setSeleccion(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
 
  const alternarTodos = () =>
    setSeleccion(todosMarcados ? [] : equiposArea.map(eq => eq.id_scomp));
 
  const cambiarArea = (valor) => {
    setAreaOrigen(valor);
    setSeleccion([]);
    setForm(f => ({ ...f, destino_area: '' })); // el destino no puede ser el mismo laboratorio
  };
 
  // No se ofrece como destino el laboratorio de donde salen
  const areasDestino = areas.filter(a => String(a.id) !== String(areaOrigen));
  const areaOrigenNombre = areas.find(a => String(a.id) === String(areaOrigen))?.nombre || '';
 
  const restantes = solicitados != null ? solicitados - asignados : null;
  const excede = restantes !== null && seleccion.length > restantes;
 
  const handleSubmit = async () => {
    if (!areaOrigen) return aviso('Elige el laboratorio de origen');
    if (seleccion.length === 0) return aviso('Marca al menos un equipo');
    if (form.destino_tipo === 'interno' && !form.destino_area) return aviso('Selecciona el laboratorio destino');
    if (form.destino_tipo === 'externo' && !form.destino_externo.trim()) return aviso('Indica el destino externo');
 
    setLoading(true);
    try {
      const res = await authFetch(`/eventos/${eventoId}/equipos`, {
        method: 'POST',
        body: JSON.stringify({
          equipos:            seleccion,
          destino_area:       form.destino_tipo === 'interno' ? Number(form.destino_area) : null,
          destino_externo:    form.destino_tipo === 'externo' ? form.destino_externo.trim() : null,
          destino_especifico: form.destino_especifico.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        const n = seleccion.length;
        Swal.fire({
          icon: 'success',
          title: `${n} ${plural(n, 'equipo asignado', 'equipos asignados')}`,
          timer: 1400, showConfirmButton: false,
        });
        onSuccess?.();
      } else {
        // Es "todo o nada": si uno falla, no se asigna ninguno
        Swal.fire({ icon: 'error', title: 'No se pudo asignar', text: data.error, confirmButtonColor: '#2563eb' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión', confirmButtonColor: '#2563eb' });
    } finally {
      setLoading(false);
    }
  };
 
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 flex flex-col max-h-[90vh] overflow-y-auto">
 
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-xl"><Monitor size={16} className="text-blue-600" /></div>
            <div>
              <h2 className="text-sm font-bold text-gray-800">Asignar Equipos al Evento</h2>
              {solicitados != null && (
                <p className="text-[11px] text-gray-400">{asignados} de {solicitados} solicitados ya asignados</p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:bg-gray-100 rounded-xl transition-colors"><X size={16} /></button>
        </div>
 
        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 space-y-4">
 
          {/* 1. Laboratorio de origen */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`${labelCls} mb-0`}>Laboratorio de origen *</label>
              {!fetching && enLaboratorios.length > 0 && (
                <span className="text-[11px] text-gray-400">
                  <span className="font-semibold text-gray-600">{totalDisponibles}</span> {plural(totalDisponibles, 'disponible', 'disponibles')}
                  {' '}de {enLaboratorios.length}
                </span>
              )}
            </div>
            {fetching ? (
              <div className="flex justify-center py-4"><Loader2 size={16} className="animate-spin text-blue-400" /></div>
            ) : areasConDisponibles.length === 0 ? (
              <p className="text-xs text-gray-500 bg-amber-50 border border-amber-100 rounded-xl p-3 leading-relaxed">
                No hay equipos disponibles. Los que hay están en mantenimiento, en traslado o en otro evento.
              </p>
            ) : (
              <select value={areaOrigen} onChange={e => cambiarArea(e.target.value)} className={inputCls}>
                <option value="">Seleccionar laboratorio…</option>
                {areasConDisponibles.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.nombre} — {a.disponibles} {plural(a.disponibles, 'disponible', 'disponibles')}
                    {a.total > a.disponibles ? ` de ${a.total}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
 
          {/* 2. Equipos disponibles del laboratorio */}
          {areaOrigen && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`${labelCls} mb-0`}>
                  {equiposArea.length} {plural(equiposArea.length, 'equipo disponible', 'equipos disponibles')}
                </label>
                <span className="text-[11px] text-gray-400">
                  <span className="font-semibold text-gray-600">{seleccion.length}</span> {plural(seleccion.length, 'seleccionado', 'seleccionados')}
                </span>
              </div>
 
              <div className="border border-gray-100 rounded-xl overflow-hidden">
                <label className="flex items-center gap-3 px-3 py-2 bg-gray-50 border-b border-gray-100 cursor-pointer text-xs font-semibold text-gray-600">
                  <input type="checkbox" checked={todosMarcados} onChange={alternarTodos}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                  Seleccionar todos ({equiposArea.length})
                </label>
 
                <div className="max-h-52 overflow-y-auto divide-y divide-gray-50">
                  {equiposArea.map(eq => {
                    const marcado = seleccion.includes(eq.id_scomp);
                    return (
                      <label key={eq.id_scomp}
                        className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors
                          ${marcado ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                        <input type="checkbox" checked={marcado}
                          onChange={() => alternar(eq.id_scomp)}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-gray-700 leading-none">{eq.id_scomp}</p>
                          <p className="text-[10px] text-gray-400 mt-0.5 truncate">{eq.marca} {eq.modelo}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
 
              {noDisponiblesEnArea > 0 && (
                <p className="text-[11px] text-gray-400 mt-2">
                  {noDisponiblesEnArea} {plural(noDisponiblesEnArea, 'equipo de este laboratorio no está disponible', 'equipos de este laboratorio no están disponibles')} (mantenimiento, traslado o evento).
                </p>
              )}
 
              {excede && (
                <p className="text-[11px] text-amber-700 mt-2">
                  Estás asignando {seleccion.length} equipos y a este evento solo le faltan {Math.max(restantes, 0)}.
                </p>
              )}
            </div>
          )}
 
          {/* Aviso de lo que va a pasar */}
          {seleccion.length > 0 && (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-800 leading-relaxed">
              {seleccion.length === 1 ? 'Sale 1 equipo' : `Salen ${seleccion.length} equipos`} de <strong>{areaOrigenNombre}</strong>.
              Se registrará un movimiento por equipo y quedarán en <strong>En Evento</strong> hasta que los marques como devueltos.
            </div>
          )}
 
          {/* 3. Destino */}
          <div>
            <label className={labelCls}>Destino *</label>
            <div className="flex rounded-xl border border-gray-200 overflow-hidden text-xs font-semibold mb-2">
              {[['interno', 'Laboratorio interno'], ['externo', 'Externo']].map(([val, label]) => (
                <button key={val} type="button"
                  onClick={() => setForm(f => ({ ...f, destino_tipo: val, destino_area: '', destino_externo: '' }))}
                  className={`flex-1 py-2 transition-colors
                    ${form.destino_tipo === val ? 'bg-blue-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}>
                  {label}
                </button>
              ))}
            </div>
            {form.destino_tipo === 'interno' ? (
              <select value={form.destino_area} onChange={e => setForm(f => ({ ...f, destino_area: e.target.value }))} className={inputCls}>
                <option value="">Seleccionar laboratorio…</option>
                {areasDestino.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            ) : (
              <input value={form.destino_externo} maxLength={100}
                onChange={e => setForm(f => ({ ...f, destino_externo: e.target.value }))}
                placeholder="Ej. Edificio 3, Innovatec…" className={inputCls} />
            )}
          </div>
 
          {/* Especificación opcional */}
          <div>
            <label className={labelCls}>Especificación (opcional)</label>
            <input value={form.destino_especifico} maxLength={50}
              onChange={e => setForm(f => ({ ...f, destino_especifico: e.target.value }))}
              placeholder="Ej. Salón 5, Mesa 3…" className={inputCls} />
            <p className="text-[10px] text-gray-400 mt-1">
              {form.destino_tipo === 'interno'
                ? 'En un laboratorio interno la especificación queda solo en el evento.'
                : 'Se aplica a todos los equipos seleccionados.'}
            </p>
          </div>
        </div>
 
        {/* Footer */}
        <div className="flex gap-3 p-5 border-t border-gray-100">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
            Cancelar
          </button>
          <button onClick={handleSubmit} disabled={loading || seleccion.length === 0}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 shadow-md shadow-blue-100 transition-all">
            {loading
              ? <><Loader2 size={14} className="animate-spin" /> Asignando…</>
              : <><Monitor size={14} /> {seleccion.length > 1 ? `Asignar ${seleccion.length} equipos` : 'Asignar'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}