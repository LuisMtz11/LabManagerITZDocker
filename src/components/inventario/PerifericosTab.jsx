import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Plus, Edit, Trash2, Search, X, Upload, FileSpreadsheet, Loader2, FilterX } from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../hooks/usePermissions';
import ModalResultadoImportacion from '../equipos/ModalResultadoImportacion';

const TIPOS = ['Monitor', 'Teclado', 'Mouse'];
const ESTADOS_PERIFERICO = ['Activo', 'En mantenimiento', 'Inactivo', 'Baja', 'Extraviado'];
const VACIO = { codigo: '', tipo: TIPOS[0], marca_id: '', modelo_id: '', equipo_id: '', area_id: '' };

const estadoBadgeCls = (estado) => {
  switch (estado) {
    case 'Activo':
      return 'bg-green-50 text-green-700 border-green-200';
    case 'En mantenimiento':
      return 'bg-yellow-50 text-yellow-700 border-yellow-200';
    case 'Inactivo':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    default:
      return 'bg-red-50 text-red-700 border-red-200';
  }
};

const inputCls = 'w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500';

const PerifericosTab = () => {
  const { token } = useAuth();
  const { can } = usePermissions();
  const [lista, setLista] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [areas, setAreas] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [loadingModelos, setLoadingModelos] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [filtroMarca, setFiltroMarca] = useState('Todas');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [filtroArea, setFiltroArea] = useState('Todas');
  const [filtroEquipo, setFiltroEquipo] = useState('Todos');
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState(null);
  const [modal, setModal] = useState(null); // null | { id?, ...form }
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [plantillaLoading, setPlantillaLoading] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [resultadoImportacion, setResultadoImportacion] = useState(null);
  const fileInputRef = useRef(null);

  const headers = useMemo(() => ({
    'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
  }), [token]);

  const cargar = useCallback(async () => {
    const [p, e, a, m] = await Promise.all([
      fetch(`${CONFIG.API_URL}/perifericos`, { headers }).then(r => r.json()),
      fetch(`${CONFIG.API_URL}/equipos`,     { headers }).then(r => r.json()),
      fetch(`${CONFIG.API_URL}/areas`,       { headers }).then(r => r.json()),
      fetch(`${CONFIG.API_URL}/marcas`,      { headers }).then(r => r.json()),
    ]);
    setLista(Array.isArray(p) ? p : []);
    setEquipos(Array.isArray(e) ? e : []);
    setAreas(Array.isArray(a) ? a : []);
    setMarcas(Array.isArray(m) ? m : []);
  }, [headers]);

  useEffect(() => { cargar().catch(() => {}); }, [cargar]);

  // Modelos disponibles según la marca elegida en el formulario
  useEffect(() => {
    if (!modal || !modal.marca_id) { setModelos([]); return; }
    setLoadingModelos(true);
    fetch(`${CONFIG.API_URL}/modelos/marca/${modal.marca_id}`, { headers })
      .then(r => r.json())
      .then(data => setModelos(Array.isArray(data) ? data : []))
      .catch(() => setModelos([]))
      .finally(() => setLoadingModelos(false));
  }, [modal?.marca_id, headers]);

  const tiposUnicos = useMemo(
    () => ['Todos', ...new Set([...TIPOS, ...lista.map(p => p.tipo).filter(Boolean)])],
    [lista]
  );
  const marcasUnicas = useMemo(
    () => ['Todas', ...new Set(lista.map(p => p.marca).filter(Boolean))],
    [lista]
  );
  const areasUnicas = useMemo(
    () => ['Todas', ...new Set(lista.map(p => p.area_efectiva || p.area_nombre).filter(Boolean))],
    [lista]
  );
  const equiposAsignadosUnicos = useMemo(
    () => [...new Set(lista.map(p => p.equipo_id).filter(Boolean))].sort(),
    [lista]
  );

  const hayFiltrosActivos =
    busqueda !== '' ||
    filtroTipo !== 'Todos' ||
    filtroMarca !== 'Todas' ||
    filtroEstado !== 'Todos' ||
    filtroArea !== 'Todas' ||
    filtroEquipo !== 'Todos';

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroTipo('Todos');
    setFiltroMarca('Todas');
    setFiltroEstado('Todos');
    setFiltroArea('Todas');
    setFiltroEquipo('Todos');
  };

  const filtrados = lista.filter(p => {
    const t = busqueda.trim().toLowerCase();
    const areaItem = p.area_efectiva || p.area_nombre || '';
    const cumpleBusqueda =
      !t ||
      p.codigo?.toLowerCase().includes(t) ||
      p.tipo?.toLowerCase().includes(t) ||
      p.marca?.toLowerCase().includes(t) ||
      p.modelo?.toLowerCase().includes(t) ||
      p.equipo_id?.toLowerCase().includes(t) ||
      areaItem.toLowerCase().includes(t);

    const cumpleTipo = filtroTipo === 'Todos' || p.tipo === filtroTipo;
    const cumpleMarca = filtroMarca === 'Todas' || (p.marca || '') === filtroMarca;
    const cumpleEstado = filtroEstado === 'Todos' || p.estado === filtroEstado;
    const cumpleArea = filtroArea === 'Todas' || areaItem === filtroArea;
    const cumpleEquipo =
      filtroEquipo === 'Todos' ||
      (filtroEquipo === 'CON_EQUIPO' && Boolean(p.equipo_id)) ||
      (filtroEquipo === 'SIN_EQUIPO' && !p.equipo_id) ||
      p.equipo_id === filtroEquipo;

    return cumpleBusqueda && cumpleTipo && cumpleMarca && cumpleEstado && cumpleArea && cumpleEquipo;
  });

  const onChange = (e) => setModal(m => ({ ...m, [e.target.name]: e.target.value }));

  // Marca cambia -> se limpia el modelo elegido
  const onMarcaChange = (e) => {
    const { value } = e.target;
    setModal(m => ({ ...m, marca_id: value, modelo_id: '' }));
  };

  // Equipo cambia -> autoasigna el área física actual del equipo
  const onEquipoChange = (e) => {
    const { value } = e.target;
    const equipo = equipos.find(eq => eq.id_scomp === value);
    setModal(m => ({
      ...m,
      equipo_id: value,
      area_id: equipo?.ubi_id ? String(equipo.ubi_id) : m.area_id,
    }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!modal.codigo.trim()) { setError('El código es obligatorio'); return; }
    if (!modal.marca_id) { setError('Selecciona una marca'); return; }
    if (!modal.modelo_id) { setError('Selecciona un modelo'); return; }
    setSaving(true); setError(null);

    const marcaSel = marcas.find(m => String(m.id) === String(modal.marca_id));
    const modeloSel = modelos.find(m => String(m.id) === String(modal.modelo_id));

    const body = {
    codigo: modal.codigo.trim(),
    tipo: modal.tipo,
    modelo_id: Number(modal.modelo_id),
    equipo_id: modal.equipo_id || null,
    area_id: modal.area_id ? Number(modal.area_id) : null,
    estado: modal.id ? modal.estadoOriginal : 'Activo',
    };

    try {
      const res = await fetch(`${CONFIG.API_URL}/perifericos${modal.id ? `/${modal.id}` : ''}`, {
        method: modal.id ? 'PUT' : 'POST', headers, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Error al guardar'); return; }
      setModal(null);
      cargar();
      Swal.fire({ icon: 'success', title: 'Periférico guardado', timer: 1500, showConfirmButton: false });
    } catch {
      setError('Error de conexión con el servidor');
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async (p) => {
    const r = await Swal.fire({
      title: `¿Eliminar ${p.codigo}?`, text: 'Esta acción no se puede deshacer.', icon: 'warning',
      showCancelButton: true, confirmButtonColor: '#dc2626',
      confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar',
    });
    if (!r.isConfirmed) return;
    const res = await fetch(`${CONFIG.API_URL}/perifericos/${p.id}`, { method: 'DELETE', headers });
    if (res.ok) cargar();
    else Swal.fire('Error', (await res.json()).error || 'No se pudo eliminar', 'error');
  };

  const abrirNuevo = () => {
    setError(null);
    setModal({ ...VACIO });
  };

  const abrirEditar = (p) => {
  setError(null);
  const marcaMatch = marcas.find(m => m.nombre.toUpperCase() === (p.marca || '').toUpperCase());
  setModal({
    id: p.id,
    codigo: p.codigo,
    tipo: p.tipo,
    marca_id: marcaMatch ? String(marcaMatch.id) : '',
    modelo_id: p.modelo_id ? String(p.modelo_id) : '',
    equipo_id: p.equipo_id || '',
    area_id: p.area_id ? String(p.area_id) : '',
    estadoOriginal: p.estado,
  });
};

  const handleCambiarEstado = async (p, nuevoEstado) => {
    if (!nuevoEstado || nuevoEstado === p.estado) return;

    const liberaEquipo = (nuevoEstado === 'Baja' || nuevoEstado === 'Extraviado') && p.equipo_id;
    const textoConfirm = liberaEquipo
      ? `El periférico ${p.codigo} pasará a "${nuevoEstado}" y se desvinculará automáticamente del equipo ${p.equipo_id}.`
      : `¿Deseas cambiar el estado de ${p.codigo} de "${p.estado}" a "${nuevoEstado}"?`;

    const res = await Swal.fire({
      title: '¿Cambiar estado?',
      text: textoConfirm,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: nuevoEstado === 'Baja' || nuevoEstado === 'Extraviado' ? '#dc2626' : '#2563eb',
      confirmButtonText: 'Confirmar',
      cancelButtonText: 'Cancelar',
    });

    if (!res.isConfirmed) return;

    setCambiandoEstadoId(p.id);
    try {
      const resp = await fetch(`${CONFIG.API_URL}/perifericos/${p.id}/estado`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        Swal.fire({ icon: 'error', title: 'Error', text: data.error || 'No se pudo cambiar el estado' });
        return;
      }
      await cargar();
      Swal.fire({ icon: 'success', title: 'Estado actualizado', timer: 1400, showConfirmButton: false });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión' });
    } finally {
      setCambiandoEstadoId(null);
    }
  };

  const handleDescargarPlantilla = async () => {
    setPlantillaLoading(true);
    const authToken = token || localStorage.getItem('token');
    try {
      const res = await fetch(`${CONFIG.API_URL}/perifericos/plantilla`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'Error al descargar plantilla' });
        return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'plantilla_perifericos.xlsx';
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
      const res = await fetch(`${CONFIG.API_URL}/perifericos/importar`, {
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
        await cargar();
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error de conexión con el servidor' });
    } finally {
      setImportLoading(false);
    }
  };



  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-4 border-b border-gray-100 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative w-full sm:flex-1 sm:max-w-md">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <input
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar por código, tipo, marca/modelo, equipo o área..."
              className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {can('gestionarPerifericos') && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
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
              <button onClick={abrirNuevo}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                <Plus size={16} /> Agregar periférico
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
          <select
            value={filtroTipo}
            onChange={e => setFiltroTipo(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
          >
            {tiposUnicos.map(t => (
              <option key={t} value={t}>{t === 'Todos' ? 'Tipo: Todos' : t}</option>
            ))}
          </select>

          <select
            value={filtroMarca}
            onChange={e => setFiltroMarca(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
          >
            {marcasUnicas.map(m => (
              <option key={m} value={m}>{m === 'Todas' ? 'Marca: Todas' : m}</option>
            ))}
          </select>

          <select
            value={filtroEstado}
            onChange={e => setFiltroEstado(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="Todos">Estado: Todos</option>
            {ESTADOS_PERIFERICO.map(est => (
              <option key={est} value={est}>{est}</option>
            ))}
          </select>

          <select
            value={filtroArea}
            onChange={e => setFiltroArea(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
          >
            {areasUnicas.map(a => (
              <option key={a} value={a}>{a === 'Todas' ? 'Área: Todas' : a}</option>
            ))}
          </select>

          <select
            value={filtroEquipo}
            onChange={e => setFiltroEquipo(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="Todos">Equipo: Todos</option>
            <option value="CON_EQUIPO">Con equipo asignado</option>
            <option value="SIN_EQUIPO">Sin equipo asignado</option>
            {equiposAsignadosUnicos.map(eqId => (
              <option key={eqId} value={eqId}>{eqId}</option>
            ))}
          </select>

          {hayFiltrosActivos && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg border border-gray-200 transition-colors"
            >
              <FilterX size={14} /> Limpiar
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-gray-50 text-gray-400 font-bold border-b border-gray-100 uppercase text-[10px] tracking-widest">
            <tr>
              <th className="p-4">Código</th><th className="p-4">Tipo</th><th className="p-4">Marca / Modelo</th>
              <th className="p-4">Estado</th><th className="p-4">Equipo</th><th className="p-4">Área</th><th className="p-4 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtrados.length === 0 && (
              <tr><td colSpan="7" className="p-8 text-center text-gray-400">Sin periféricos</td></tr>
            )}
            {filtrados.map(p => (
              <tr key={p.id} className="hover:bg-slate-50/50">
                <td className="p-4 font-bold text-gray-800">{p.codigo}</td>
                <td className="p-4">{p.tipo}</td>
                <td className="p-4">{[p.marca, p.modelo].filter(Boolean).join(' ') || 'N/A'}</td>
                <td className="p-4">
                  {can('gestionarPerifericos') ? (
                    <select
                      value={p.estado}
                      disabled={cambiandoEstadoId === p.id}
                      onChange={e => handleCambiarEstado(p, e.target.value)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border outline-none cursor-pointer transition-colors disabled:opacity-60 ${estadoBadgeCls(p.estado)}`}
                    >
                      {ESTADOS_PERIFERICO.map(est => (
                        <option key={est} value={est} className="bg-white text-gray-800 font-medium">
                          {est}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-block ${estadoBadgeCls(p.estado)}`}>
                      {p.estado}
                    </span>
                  )}
                </td>
                <td className="p-4">
                  {p.equipo_id
                    ? <span className="font-mono font-semibold text-gray-700">{p.equipo_id}</span>
                    : <span className="text-gray-400">Sin asignar</span>}
                </td>
                <td className="p-4 text-gray-600">
                  {p.area_efectiva || p.area_nombre || <span className="text-gray-400">Sin área</span>}
                </td>
                <td className="p-4">
                  <div className="flex justify-center gap-1">
                    {can('gestionarPerifericos') && (
                      <button onClick={() => abrirEditar(p)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"><Edit size={18} /></button>
                    )}
                    {can('eliminarPeriferico') && (
                      <button onClick={() => eliminar(p)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={18} /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-800">{modal.id ? 'Editar periférico' : 'Nuevo periférico'}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:bg-gray-100 p-2 rounded-lg"><X size={20} /></button>
            </div>
            <form onSubmit={guardar} className="p-6">
              {error && <div className="mb-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Campo label="Código *">
                  <input name="codigo" value={modal.codigo} onChange={onChange} className={inputCls} placeholder="Ej. MON-0012" />
                </Campo>
                <Campo label="Tipo">
                  <select name="tipo" value={modal.tipo} onChange={onChange} className={inputCls}>
                    {TIPOS.map(t => <option key={t}>{t}</option>)}
                  </select>
                </Campo>

                <Campo label="Marca *">
                  <select name="marca_id" value={modal.marca_id} onChange={onMarcaChange} className={inputCls}>
                    <option value="">Selecciona una marca</option>
                    {marcas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                  </select>
                </Campo>
                <Campo label="Modelo *">
                  <select
                    name="modelo_id"
                    value={modal.modelo_id}
                    onChange={onChange}
                    disabled={!modal.marca_id || loadingModelos}
                    className={`${inputCls} disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed`}
                  >
                    <option value="">
                      {!modal.marca_id
                        ? 'Primero elige una marca'
                        : loadingModelos
                          ? 'Cargando...'
                          : modelos.length === 0
                            ? 'Sin modelos registrados'
                            : 'Selecciona un modelo'}
                    </option>
                    {modelos.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                  </select>
                </Campo>

                <Campo label="Equipo asignado">
                  <select name="equipo_id" value={modal.equipo_id} onChange={onEquipoChange} className={inputCls}>
                    <option value="">Sin asignar</option>
                    {equipos.map(e => <option key={e.id_scomp} value={e.id_scomp}>{e.id_scomp} — {e.marca} {e.modelo}</option>)}
                  </select>
                </Campo>
                <Campo label="Área">
                  <select name="area_id" value={modal.area_id} onChange={onChange} className={inputCls}>
                    <option value="">Sin área</option>
                    {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                  </select>
                </Campo>
              </div>
              <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-100">
                <button type="button" onClick={() => setModal(null)} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">Cancelar</button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-70">
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ModalResultadoImportacion
        resultado={resultadoImportacion}
        onClose={() => setResultadoImportacion(null)}
        identificadorLabel="Código"
      />
    </div>
  );
};

const Campo = ({ label, children }) => (
  <div>
    <label className="block text-sm font-bold text-gray-700 mb-2">{label}</label>
    {children}
  </div>
);

export default PerifericosTab;