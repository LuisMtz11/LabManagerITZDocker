import React, { useState, useEffect } from 'react';
import { X, Tag, Barcode, FileText, Hash, Monitor, Box, MapPin, Building2 } from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';
import { usePermissions } from '../../hooks/usePermissions';

const ModalEditarEquipo = ({ isOpen, onClose, equipo, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const { isAdmin } = usePermissions();

  // Catálogos
  const [areas, setAreas] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [modelos, setModelos] = useState([]);

  // Selección de cascada Marca -> Modelo
  const [marcaId, setMarcaId] = useState('');
  const [modeloId, setModeloId] = useState('');

  const [formData, setFormData] = useState({
    id_scomp: '',
    no_serie: '',
    no_inventario: '',
    no_sep: '',
    estado: 'Activo',
    area_id: ''
  });

  // Cargar catálogos iniciales al abrir el modal
  useEffect(() => {
    if (!isOpen) return;
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    setError(null);
    setFieldErrors({});

    // Cargar Áreas
    fetch(`${CONFIG.API_URL}/areas`, { headers })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setAreas(data);
      })
      .catch(() => {});

    // Cargar Marcas
    fetch(`${CONFIG.API_URL}/marcas`, { headers })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setMarcas(data);
      })
      .catch(() => {});
  }, [isOpen]);

  // Poblar los datos del equipo a editar
  useEffect(() => {
    if (equipo && isOpen) {
      setFormData({
        id_scomp: equipo.id_scomp || '',
        no_serie: equipo.no_serie || '',
        no_inventario: equipo.no_inventario || '',
        no_sep: equipo.no_sep || '',
        estado: equipo.estado || 'Activo',
        area_id: equipo.area_id ? String(equipo.area_id) : ''
      });

      // Si el equipo trae marca_id y modelo_id
      if (equipo.marca_id) {
        setMarcaId(String(equipo.marca_id));
      }
      if (equipo.modelo_id) {
        setModeloId(String(equipo.modelo_id));
      }
    }
  }, [equipo, isOpen]);

  // Cargar Modelos dinámicamente según la Marca seleccionada (Cascada)
  useEffect(() => {
    if (!marcaId) {
      setModelos([]);
      return;
    }

    const token = localStorage.getItem('token');
    fetch(`${CONFIG.API_URL}/marcas/${marcaId}/modelos`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setModelos(data);
        }
      })
      .catch(() => setModelos([]));
  }, [marcaId]);

  if (!isOpen) return null;

  // Manejador del cambio de Marca
  const handleMarcaChange = (e) => {
    const nuevaMarcaId = e.target.value;
    setMarcaId(nuevaMarcaId);
    setModeloId(''); // Resetear modelo al cambiar la marca
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(f => ({ ...f, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors(({ [name]: _, ...rest }) => rest);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!modeloId) {
      setError('Debe seleccionar un modelo válido.');
      return;
    }

    // Solo se valida el formato si el admin realmente lo cambió
    if (isAdmin) {
      const scompLimpio = formData.id_scomp.trim();
      if (!/^SCOMP-\d{4}$/.test(scompLimpio)) {
        setFieldErrors({ id_scomp: 'Formato: SCOMP-0001' });
        return;
      }
    }

    setLoading(true);
    setError(null);
    setFieldErrors({});

    const payload = {
      modelo_id: parseInt(modeloId, 10),
      no_serie: formData.no_serie || null,
      no_inventario: formData.no_inventario || null,
      no_sep: formData.no_sep || null,
      estado: formData.estado,
      area_id: formData.area_id ? parseInt(formData.area_id, 10) : null,
    };

    // Solo se manda id_scomp si es admin Y realmente cambió
    if (isAdmin) {
      const nuevoScomp = formData.id_scomp.trim();
      if (nuevoScomp !== equipo.id_scomp) {
        payload.id_scomp = nuevoScomp;
      }
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${CONFIG.API_URL}/equipos/${equipo.id_scomp}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        Swal.fire({
          icon: 'success',
          title: 'Actualizado',
          text: 'Los cambios se guardaron correctamente',
          timer: 1500,
          showConfirmButton: false
        });
        onSuccess();
        onClose();
      } else {
        const data = await response.json();
        setError(data.error || 'Error al actualizar el equipo');
      }
    } catch (err) {
      setError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg sm:max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
        
        {/* Encabezado */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-white">
          <h2 className="text-xl font-bold text-gray-800">Editar Equipo {equipo?.id_scomp}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 max-h-[80vh] overflow-y-auto font-sans">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">
              {error}
            </div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* ID SCOMP (editable solo para admin) */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <Tag size={12} /> ID SCOMP {!isAdmin && '(No editable)'}
              </label>
              <input 
                type="text" 
                name="id_scomp"
                disabled={!isAdmin}
                value={formData.id_scomp}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg text-sm outline-none transition-all font-semibold ${
                  !isAdmin
                    ? 'border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed'
                    : fieldErrors.id_scomp
                      ? 'border-red-400 focus:ring-2 focus:ring-red-400'
                      : 'border-gray-200 bg-white focus:ring-2 focus:ring-blue-500'
                }`}
              />
              {isAdmin && fieldErrors.id_scomp && (
                <p className="mt-1 text-[11px] text-red-500">{fieldErrors.id_scomp}</p>
              )}
              {isAdmin && !fieldErrors.id_scomp && (
                <p className="mt-1 text-[10px] text-amber-500">
                  * Cambiar el ID reasigna todos sus periféricos y movimientos asociados.
                </p>
              )}
            </div>

            {/* Estado */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Estado</label>
              <select 
                name="estado" 
                value={formData.estado} 
                onChange={handleChange} 
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Activo">Activo</option>
                <option value="En mantenimiento">En mantenimiento</option>
                <option value="Inactivo">Inactivo</option>
                <option value="Baja">Baja</option>
                <option value="Extraviado">Extraviado</option>
                <option value="En Evento">En Evento</option>
              </select>
            </div>

            {/* No. Serie */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <Barcode size={12} /> No. Serie
              </label>
              <input 
                type="text" 
                name="no_serie" 
                value={formData.no_serie} 
                onChange={handleChange} 
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" 
              />
            </div>
            
            {/* No. Inventario */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <FileText size={12} /> No. Inventario
              </label>
              <input 
                type="text" 
                name="no_inventario" 
                value={formData.no_inventario} 
                onChange={handleChange} 
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" 
              />
            </div>

            {/* No. SEP */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <Hash size={12} /> No. SEP
              </label>
              <input 
                type="text" 
                name="no_sep" 
                value={formData.no_sep} 
                onChange={handleChange} 
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" 
              />
            </div>

            <div className="col-span-1 md:col-span-2 border-t border-gray-100 my-1"></div>

            {/* Marca (Cascada 1) */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <Box size={12} /> Marca *
              </label>
              <select
                value={marcaId}
                onChange={handleMarcaChange}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Selecciona Marca --</option>
                {marcas.map(m => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </select>
            </div>

            {/* Modelo (Cascada 2) */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <Monitor size={12} /> Modelo *
              </label>
              <select
                disabled={!marcaId}
                value={modeloId}
                onChange={(e) => setModeloId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-400"
              >
                <option value="">{marcaId ? '-- Selecciona Modelo --' : 'Primero selecciona marca'}</option>
                {modelos.map(mod => (
                  <option key={mod.id} value={mod.id}>{mod.nombre}</option>
                ))}
              </select>
            </div>

            {/* ÁREA ASIGNADA (SÓLO ADMIN) */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-1">
                <Building2 size={12} /> Área Asignada 
              </label>
              <select 
                name="area_id" 
                value={formData.area_id} 
                onChange={handleChange} 
                disabled={!isAdmin} 
                className={`w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 ${!isAdmin ? 'bg-gray-100 cursor-not-allowed text-gray-500' : 'bg-white'}`}
              >
                <option value="">-- Sin Asignar --</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
              {!isAdmin && <p className="text-[10px] text-red-400 mt-1">* Solo administradores pueden reasignar áreas.</p>}
            </div>

          </div>

          <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button 
              type="button" 
              onClick={onClose} 
              className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              disabled={loading} 
              className={`px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {loading ? 'Guardando...' : 'Actualizar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalEditarEquipo;