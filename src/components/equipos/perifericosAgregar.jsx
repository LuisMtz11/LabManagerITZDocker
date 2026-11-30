import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Monitor, Cpu, MapPin, Tag } from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';

export default function PerifericosPage() {
  const [perifericos, setPerifericos] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [areas, setAreas] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    codigo: '',
    tipo: 'Teclado',
    marca_id: '',
    modelo_id: '',
    estado: 'Activo',
    equipo_id: '',
    area_id: ''
  });

  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [resP, resE, resA, resMa, resMo] = await Promise.all([
        fetch(`${CONFIG.API_URL}/perifericos`, { headers }).then(r => r.json()),
        fetch(`${CONFIG.API_URL}/equipos`, { headers }).then(r => r.json()),
        fetch(`${CONFIG.API_URL}/areas`, { headers }).then(r => r.json()),
        fetch(`${CONFIG.API_URL}/marcas`, { headers }).then(r => r.json()),
        fetch(`${CONFIG.API_URL}/modelos`, { headers }).then(r => r.json()),
      ]);
      setPerifericos(Array.isArray(resP) ? resP : []);
      setEquipos(Array.isArray(resE) ? resE : []);
      setAreas(Array.isArray(resA) ? resA : []);
      setMarcas(Array.isArray(resMa) ? resMa : []);
      setModelos(Array.isArray(resMo) ? resMo : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Modelos filtrados según la marca elegida
  const modelosFiltrados = modelos.filter(m => String(m.marca_id) === String(formData.marca_id));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.codigo.trim()) return;

  if (!formData.marca_id || !formData.modelo_id) {
        return Swal.fire({
        icon: 'warning',
        title: 'Faltan datos',
        text: 'Selecciona la marca y el modelo del periférico.'
        });
    }

    const payload = {
        codigo: formData.codigo.trim(),
        tipo: formData.tipo,
        modelo_id: parseInt(formData.modelo_id, 10),
        estado: formData.estado,
        equipo_id: formData.equipo_id || null,
        area_id: formData.equipo_id ? null : (formData.area_id ? parseInt(formData.area_id, 10) : null)
    };

    try {
      const res = await fetch(`${CONFIG.API_URL}/perifericos`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        setFormData({
          codigo: '',
          tipo: 'Teclado',
          marca_id: '',
          modelo_id: '',
          estado: 'Activo',
          equipo_id: '',
          area_id: ''
        });
        cargarDatos();
        Swal.fire({ icon: 'success', title: 'Periférico Registrado', timer: 1500, showConfirmButton: false });
      } else {
        Swal.fire({ icon: 'error', title: 'Error al Registrar', text: data.error });
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error de conexión' });
    }
  };

  const handleEliminar = async (id, codigo) => {
    const confirm = await Swal.fire({
      title: `¿Eliminar periférico ${codigo}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch(`${CONFIG.API_URL}/perifericos/${id}`, { method: 'DELETE', headers });
      if (res.ok) {
        cargarDatos();
        Swal.fire({ icon: 'success', title: 'Eliminado', timer: 1500, showConfirmButton: false });
      } else {
        const data = await res.json();
        Swal.fire({ icon: 'error', title: 'Error', text: data.error });
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error de conexión' });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 font-sans">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Gestión de Periféricos</h1>
        <p className="text-sm text-gray-500">Registra y asigna teclados, mouses, monitores y otros dispositivos a los equipos</p>
      </div>

      {/* Formulario de registro */}
      <form onSubmit={handleSubmit} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 space-y-4">
        <h2 className="text-sm font-bold text-gray-700 uppercase">Registrar Nuevo Periférico</h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Código Único *</label>
            <input
              type="text"
              required
              placeholder="Ej. TEC-001"
              value={formData.codigo}
              onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Tipo *</label>
            <select
              value={formData.tipo}
              onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Teclado">Teclado</option>
              <option value="Mouse">Mouse</option>
              <option value="Monitor">Monitor</option>
              <option value="Impresora">Impresora</option>
              <option value="No-Break">No-Break</option>
              <option value="Camara">Cámara Web</option>
              <option value="Otro">Otro</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Marca</label>
            <select
              value={formData.marca_id}
              onChange={(e) => setFormData({ ...formData, marca_id: e.target.value, modelo_id: '' })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Selecciona marca --</option>
              {marcas.map((m) => (
                <option key={m.id} value={m.id}>{m.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Modelo</label>
            <select
              value={formData.modelo_id}
              onChange={(e) => setFormData({ ...formData, modelo_id: e.target.value })}
              disabled={!formData.marca_id}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-400"
            >
              <option value="">-- Selecciona modelo --</option>
              {modelosFiltrados.map((m) => (
                <option key={m.id} value={m.id}>{m.nombre}</option>
              ))}
            </select>
          </div>

          {/* Asignación Equipo */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Asignar a Equipo</label>
            <select
              value={formData.equipo_id}
              onChange={(e) => setFormData({ ...formData, equipo_id: e.target.value, area_id: '' })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Ninguno (Sin Equipo) --</option>
              {equipos.map((eq) => (
                <option key={eq.id_scomp} value={eq.id_scomp}>
                  {eq.id_scomp} - {eq.modelo_nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Asignación Área (Solo si no tiene equipo_id) */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Asignar a Área Físicamente</label>
            <select
              disabled={!!formData.equipo_id}
              value={formData.area_id}
              onChange={(e) => setFormData({ ...formData, area_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-400"
            >
              <option value="">-- Selecciona Área --</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>{a.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Estado</label>
            <select
              value={formData.estado}
              onChange={(e) => setFormData({ ...formData, estado: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Activo">Activo</option>
              <option value="Dañado">Dañado</option>
              <option value="Perdido">Perdido</option>
              <option value="Baja">Baja</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2 px-4 bg-blue-600 text-white font-medium text-sm rounded-lg hover:bg-blue-700 shadow-sm flex items-center justify-center gap-2"
            >
              <Plus size={16} /> Registrar Periférico
            </button>
          </div>
        </div>
      </form>

      {/* Tabla de Periféricos */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 text-gray-600 text-xs font-bold uppercase border-b border-gray-100">
              <th className="p-4">Código</th>
              <th className="p-4">Tipo</th>
              <th className="p-4">Marca / Modelo</th>
              <th className="p-4">Ubicación / Asignación</th>
              <th className="p-4">Estado</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-sm">
            {perifericos.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-6 text-center text-gray-400">No hay periféricos registrados.</td>
              </tr>
            ) : (
              perifericos.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-4 font-mono font-bold text-gray-800">{p.codigo}</td>
                  <td className="p-4 text-gray-700">{p.tipo}</td>
                  <td className="p-4 text-gray-600">
                    {p.marca || '-'} {p.modelo ? `(${p.modelo})` : ''}
                  </td>
                  <td className="p-4">
                    {p.equipo_id ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                        <Cpu size={12} /> {p.equipo_id}
                      </span>
                    ) : p.area_nombre ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100">
                        <MapPin size={12} /> Área: {p.area_nombre}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs">Sin asignar</span>
                    )}
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      p.estado === 'Activo' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      {p.estado}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => handleEliminar(p.id, p.codigo)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Eliminar periférico"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}