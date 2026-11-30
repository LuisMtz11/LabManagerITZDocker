import React, { useState, useEffect } from 'react';
import { X, Tag, Barcode, FileText, Hash, Monitor, Box, MapPin, Building2, Activity } from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';

const ESTADOS = ['Activo', 'En mantenimiento', 'Inactivo', 'Baja', 'Extraviado', 'En Evento'];

const EMPTY_FORM = {
  id_scomp: '', no_serie: '', no_inventario: '', no_sep: '',
  marca_id: '', modelo_id: '', estado: 'Activo', area_id: '', ubi_id: '',
};

const inputBase = 'w-full px-3 py-2.5 border-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all';
const labelCls = 'block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2';

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
});

const limpiar = (v) => (v?.trim() ? v.trim() : null);

const ModalAgregarEquipo = ({ isOpen, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [areas, setAreas] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [loadingModelos, setLoadingModelos] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});

  // Áreas y marcas al abrir el modal
  useEffect(() => {
    if (!isOpen) return;
    setError(null);

    Promise.all([
      fetch(`${CONFIG.API_URL}/areas`, { headers: authHeaders() }).then(r => r.json()),
      fetch(`${CONFIG.API_URL}/marcas`, { headers: authHeaders() }).then(r => r.json()),
    ])
      .then(([areasData, marcasData]) => {
        const listaAreas = Array.isArray(areasData) ? areasData : [];
        setAreas(listaAreas);
        setMarcas(Array.isArray(marcasData) ? marcasData : []);
        if (listaAreas.length > 0) {
          setFormData(f => ({
            ...f,
            area_id: String(listaAreas[0].id)
          }));
        }
      })
      .catch(() => setError('No se pudieron cargar los catálogos'));
  }, [isOpen]);

  // Modelos cada vez que cambia la marca
  useEffect(() => {
    if (!formData.marca_id) {
      setModelos([]);
      return;
    }
    setLoadingModelos(true);
    fetch(`${CONFIG.API_URL}/modelos/marca/${formData.marca_id}`, { headers: authHeaders() })
      .then(r => r.json())
      .then(data => setModelos(Array.isArray(data) ? data : []))
      .catch(() => setModelos([]))
      .finally(() => setLoadingModelos(false));
  }, [formData.marca_id]);

  if (!isOpen) return null;

  const validate = (data) => {
    const errs = {};
    if (!/^SCOMP-\d{4}$/.test(data.id_scomp)) errs.id_scomp = 'Formato: SCOMP-0001';
    if (!data.modelo_id) errs.modelo_id = 'El modelo es obligatorio';
    return errs;
  };

  const quitarError = (name) => {
    if (fieldErrors[name]) {
      setFieldErrors(({ [name]: _, ...rest }) => rest);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(f => ({ ...f, [name]: value }));
    quitarError(name);
  };

  // Al cambiar de marca se limpia el modelo
  const handleMarcaChange = (e) => {
    const { value } = e.target;
    setFormData(f => ({ ...f, marca_id: value, modelo_id: '' }));
    quitarError('modelo_id');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(formData);
    if (Object.keys(errs).length > 0) { setFieldErrors(errs); return; }
    setLoading(true);
    setError(null);

    try {
      // marca_id solo sirve para filtrar modelos, no se envía
      const { marca_id, ...rest } = formData;
      const payload = {
        ...rest,
        id_scomp: rest.id_scomp.trim(),
        no_serie: limpiar(rest.no_serie),
        no_inventario: limpiar(rest.no_inventario),
        no_sep: limpiar(rest.no_sep),
        modelo_id: Number(rest.modelo_id),
        area_id: rest.area_id ? Number(rest.area_id) : null,
      };

      const response = await fetch(`${CONFIG.API_URL}/equipos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        onSuccess();
        onClose();

        Swal.fire({
          icon: 'success',
          title: '¡Equipo Guardado!',
          text: 'El registro se creó correctamente.',
          timer: 2000,
          showConfirmButton: false,
        });

        setFormData({
          ...EMPTY_FORM,
          area_id: String(areas[0]?.id ?? ''),
          ubi_id: String(areas[0]?.id ?? ''),
        });
        setModelos([]);
        setFieldErrors({});
      } else {
        setError(data.error || 'Error al guardar el equipo');
      }
    } catch {
      setError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 font-sans backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg sm:max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">

        <div className="flex justify-between items-center p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="text-xl font-bold text-gray-800">Agregar Nuevo Equipo</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-6 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* ID SCOMP */}
            <div>
              <label className={labelCls}>
                <Tag size={14} className="text-blue-600" />
                ID SCOMP <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="id_scomp"
                value={formData.id_scomp}
                onChange={handleChange}
                className={`${inputBase} ${fieldErrors.id_scomp ? 'border-red-400 focus:border-red-400' : 'border-gray-300 focus:border-blue-500'}`}
                placeholder="SCOMP-0001"
              />
              {fieldErrors.id_scomp && <p className="mt-1 text-xs text-red-500">{fieldErrors.id_scomp}</p>}
            </div>

            {/* Estado */}
            <div>
              <label className={labelCls}>
                <Activity size={14} className="text-gray-600" />
                Estado
              </label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                className={`${inputBase} border-gray-300 bg-white focus:border-blue-500`}
              >
                {ESTADOS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {/* No. Serie */}
            <div>
              <label className={labelCls}>
                <Barcode size={14} className="text-gray-600" />
                No. Serie
              </label>
              <input
                type="text"
                name="no_serie"
                value={formData.no_serie}
                onChange={handleChange}
                className={`${inputBase} border-gray-300 focus:border-blue-500`}
                placeholder="Opcional"
              />
            </div>

            {/* No. Inventario */}
            <div>
              <label className={labelCls}>
                <FileText size={14} className="text-gray-600" />
                No. Inventario
              </label>
              <input
                type="text"
                name="no_inventario"
                value={formData.no_inventario}
                onChange={handleChange}
                className={`${inputBase} border-gray-300 focus:border-blue-500`}
                placeholder="Opcional"
              />
            </div>

            {/* No. SEP */}
            <div>
              <label className={labelCls}>
                <Hash size={14} className="text-gray-600" />
                No. SEP
              </label>
              <input
                type="text"
                name="no_sep"
                value={formData.no_sep}
                onChange={handleChange}
                className={`${inputBase} border-gray-300 focus:border-blue-500`}
                placeholder="Opcional"
              />
            </div>

            {/* Separador */}
            <div className="col-span-1 md:col-span-2 border-t border-gray-100 my-2"></div>

            {/* Marca (solo filtra los modelos) */}
            <div>
              <label className={labelCls}>
                <Box size={14} className="text-blue-600" />
                Marca
              </label>
              <select
                name="marca_id"
                value={formData.marca_id}
                onChange={handleMarcaChange}
                className={`${inputBase} border-gray-300 bg-white focus:border-blue-500`}
              >
                <option value="">Selecciona una marca</option>
                {marcas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </select>
            </div>

            {/* Modelo (obligatorio) */}
            <div>
              <label className={labelCls}>
                <Monitor size={14} className="text-gray-600" />
                Modelo <span className="text-red-500">*</span>
              </label>
              <select
                name="modelo_id"
                value={formData.modelo_id}
                onChange={handleChange}
                disabled={!formData.marca_id || loadingModelos}
                className={`${inputBase} bg-white disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${fieldErrors.modelo_id ? 'border-red-400 focus:border-red-400' : 'border-gray-300 focus:border-blue-500'}`}
              >
                <option value="">
                  {!formData.marca_id
                    ? 'Primero elige una marca'
                    : loadingModelos
                      ? 'Cargando...'
                      : modelos.length === 0
                        ? 'Sin modelos registrados'
                        : 'Selecciona un modelo'}
                </option>
                {modelos.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </select>
              {fieldErrors.modelo_id && <p className="mt-1 text-xs text-red-500">{fieldErrors.modelo_id}</p>}
            </div>

            {/* Pertenece a */}
            <div>
              <label className={labelCls}>
                <Building2 size={14} className="text-purple-600" />
                Pertenece a (Asignación)
              </label>
              <select
                name="area_id"
                value={formData.area_id}
                onChange={handleChange}
                className={`${inputBase} border-gray-300 bg-white focus:border-blue-500`}
              >
                {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </div>

          </div>

          <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg shadow-sm hover:bg-blue-700 transition-colors ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {loading ? 'Guardando...' : 'Guardar Equipo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalAgregarEquipo;