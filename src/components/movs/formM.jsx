import React, { useState, useMemo } from 'react';
import { ArrowRightLeft, RotateCcw, Building2, MapPin, Calendar, User, Filter } from 'lucide-react';
import { inputCls, labelCls } from './constants';

const FormularioMovimiento = ({ formData, setFormData, equipos, areas, onSubmit }) => {
  const [filtroArea, setFiltroArea] = useState('Todas');

  const equiposActivos = useMemo(
    () => equipos.filter(e =>
      e.estado === 'Activo' &&
      !e.movimiento_pendiente_id &&
      !e.mantenimiento_abierto
    ),
    [equipos]
  );

  const ubicacionesUnicas = useMemo(() => {
    const set = new Set(
      equiposActivos
        .map(e => e.area_actual || e.ubicacion_externa)
        .filter(Boolean)
    );
    return ['Todas', ...Array.from(set).sort()];
  }, [equiposActivos]);

  const equiposDisponibles = useMemo(() => {
    if (filtroArea === 'Todas') return equiposActivos;
    return equiposActivos.filter(
      e => (e.area_actual || e.ubicacion_externa) === filtroArea
    );
  }, [equiposActivos, filtroArea]);

  const handleChange = e => setFormData(f => ({ ...f, [e.target.name]: e.target.value }));

  const toggleEquipo = (id_scomp) => {
    setFormData(f => {
      const yaEsta = f.equiposSeleccionados.includes(id_scomp);
      return {
        ...f,
        equiposSeleccionados: yaEsta
          ? f.equiposSeleccionados.filter(id => id !== id_scomp)
          : [...f.equiposSeleccionados, id_scomp],
      };
    });
  };

  const resetForm = () => {
    setFiltroArea('Todas');
    setFormData({
      equiposSeleccionados: [],
      tipoDestino: 'area',
      destino_id: '',
      destino_edificio: '',
      destino_salon: '',
      fecha_movimiento: new Date().toISOString().slice(0, 10),
      fecha_retorno_programada: '',
      solicitante: '',
      motivo: '',
    });
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">

      <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
          <ArrowRightLeft size={16} className="text-blue-600" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-gray-800">Registrar Movimiento</h2>
          <p className="text-[11px] text-gray-400">Selecciona los equipos y el destino del traslado</p>
        </div>
      </div>

      <div className="p-6">
        <form onSubmit={onSubmit} className="space-y-5">

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`${labelCls} mb-0`}>
                Equipos a Trasladar ({formData.equiposSeleccionados.length} seleccionados)
              </label>

              <div className="flex items-center gap-1.5">
                <Filter size={12} className="text-gray-400" />
                <select
                  value={filtroArea}
                  onChange={e => setFiltroArea(e.target.value)}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {ubicacionesUnicas.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>

            <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto divide-y divide-gray-100">
              {equiposDisponibles.length === 0 && (
                <p className="p-4 text-xs text-gray-400 text-center">No hay equipos disponibles en esta ubicación.</p>
              )}
              {equiposDisponibles.map(e => (
                <label
                  key={e.id_scomp}
                  className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={formData.equiposSeleccionados.includes(e.id_scomp)}
                    onChange={() => toggleEquipo(e.id_scomp)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-gray-800">{e.id_scomp}</span>
                    <span className="text-gray-400 text-xs ml-2">{e.marca} {e.modelo}</span>
                  </div>
                  <span className="text-[10px] text-gray-400 shrink-0">
                    {e.area_actual || e.ubicacion_externa || 'Sin ubicación'}
                  </span>
                </label>
              ))}
            </div>

            {formData.equiposSeleccionados.length > 0 && (
              <button
                type="button"
                onClick={() => setFormData(f => ({ ...f, equiposSeleccionados: [] }))}
                className="mt-1.5 text-[11px] text-gray-400 hover:text-red-500 transition-colors"
              >
                Limpiar selección ({formData.equiposSeleccionados.length})
              </button>
            )}
          </div>

          <div>
            <label className={labelCls}>Destino</label>
            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => setFormData(f => ({ ...f, tipoDestino: 'area', destino_edificio: '', destino_salon: '' }))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  formData.tipoDestino === 'area'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                <MapPin size={13} /> Laboratorio
              </button>
              <button
                type="button"
                onClick={() => setFormData(f => ({ ...f, tipoDestino: 'externo', destino_id: '' }))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  formData.tipoDestino === 'externo'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                <Building2 size={13} /> Edificio / Salón externo
              </button>
            </div>

            {formData.tipoDestino === 'area' ? (
              <select
                name="destino_id"
                value={formData.destino_id}
                onChange={handleChange}
                className={inputCls}
              >
                <option value="">Seleccione un laboratorio…</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  name="destino_edificio"
                  value={formData.destino_edificio}
                  onChange={handleChange}
                  placeholder="Edificio (ej. Edificio 8)"
                  className={inputCls}
                />
                <input
                  type="text"
                  name="destino_salon"
                  value={formData.destino_salon}
                  onChange={handleChange}
                  placeholder="Salón / Área (ej. Salón 5)"
                  className={inputCls}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>
                <Calendar size={12} className="inline mr-1" />
                Fecha del Movimiento
              </label>
              <input
                type="date"
                name="fecha_movimiento"
                value={formData.fecha_movimiento}
                onChange={handleChange}
                required
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <Calendar size={12} className="inline mr-1" />
                Fecha Límite de Regreso
              </label>
              <input
                type="date"
                name="fecha_retorno_programada"
                value={formData.fecha_retorno_programada}
                onChange={handleChange}
                required
                min={formData.fecha_movimiento}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>
              <User size={12} className="inline mr-1" />
              Solicitado por
            </label>
            <input
              type="text"
              name="solicitante"
              value={formData.solicitante}
              onChange={handleChange}
              placeholder="Nombre de quien solicita el traslado"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Motivo del Traslado</label>
            <textarea
              name="motivo"
              value={formData.motivo}
              onChange={handleChange}
              rows="2"
              placeholder="Ej. Préstamo para evento, reasignación permanente…"
              className={`${inputCls} resize-none`}
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <RotateCcw size={13} /> Limpiar
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-200 transition-all"
            >
              <ArrowRightLeft size={14} /> Confirmar Movimiento
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default FormularioMovimiento;