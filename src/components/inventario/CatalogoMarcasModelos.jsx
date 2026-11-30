import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Edit, Trash2, Tag, Monitor } from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../hooks/usePermissions';
import ModalAgregarMarcaModelo from './AgregarMarcaModelo';
import ModalEditarMarcaModelo from './EditarMarcaModelo';


const CatalogoMarcasModelos = () => {
  const { token } = useAuth();
  const { can } = usePermissions();
  const [marcas, setMarcas] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [marcaSel, setMarcaSel] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState(null); // { tipo: 'marca'|'modelo', item }

  const api = useCallback(async (path, method = 'GET', body) => {
    const res = await fetch(`${CONFIG.API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Error en la solicitud');
    return data;
  }, [token]);

  const cargarMarcas = useCallback(
    () => api('/marcas').then(setMarcas).catch(e => Swal.fire('Error', e.message, 'error')),
    [api]
  );
  const cargarModelos = useCallback(
    (id) => api(`/modelos/marca/${id}`).then(setModelos).catch(() => setModelos([])),
    [api]
  );

  useEffect(() => { cargarMarcas(); }, [cargarMarcas]);
  useEffect(() => {
    if (marcaSel) cargarModelos(marcaSel.id); else setModelos([]);
  }, [marcaSel, cargarModelos]);

  const ejecutar = async (fn) => {
    try { await fn(); }
    catch (e) { Swal.fire('Error', e.message, 'error'); }
  };

  // ── Marcas ──
  const eliminarMarca = async (m) => {
    const r = await Swal.fire({
      title: `¿Eliminar "${m.nombre}"?`,
      text: 'Se eliminarán también todos sus modelos.',
      icon: 'warning', showCancelButton: true, confirmButtonColor: '#dc2626',
      confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar',
    });
    if (r.isConfirmed) ejecutar(async () => {
      await api(`/marcas/${m.id}`, 'DELETE');
      if (marcaSel?.id === m.id) setMarcaSel(null);
      cargarMarcas();
    });
  };

  // ── Modelos ──
  const eliminarModelo = async (m) => {
    const r = await Swal.fire({
      title: `¿Eliminar "${m.nombre}"?`, icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#dc2626', confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar',
    });
    if (r.isConfirmed) ejecutar(async () => {
      await api(`/modelos/${m.id}`, 'DELETE');
      cargarModelos(marcaSel.id);
    });
  };

  const Fila = ({ activa, onClick, children, onEdit, onDelete }) => (
    <li
      onClick={onClick}
      className={`flex items-center justify-between px-4 py-3 text-sm ${onClick ? 'cursor-pointer' : ''} ${
        activa ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-slate-50 text-gray-700'
      }`}
    >
      <span>{children}</span>
      <span className="flex gap-1" onClick={e => e.stopPropagation()}>
        {can('gestionarCatalogos') && (
          <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-blue-600 rounded"><Edit size={16} /></button>
        )}
        {can('gestionarCatalogos') && (
          <button onClick={onDelete} className="p-1.5 text-gray-400 hover:text-red-600 rounded"><Trash2 size={16} /></button>
        )}
      </span>
    </li>
  );

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex justify-between items-center px-4 py-3 border-b border-gray-100 bg-gray-50">
        <h3 className="font-bold text-gray-800 flex items-center gap-2">
          <Tag size={16} /> Marcas y modelos
        </h3>
        {can('gestionarCatalogos') && (
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700"
          >
            <Plus size={14} /> Agregar
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-100">
        {/* Columna Marcas */}
        <div>
          <div className="px-4 py-2.5 text-xs font-bold text-gray-400 uppercase tracking-widest bg-gray-50/50 border-b border-gray-100 flex items-center gap-2">
            <Tag size={13} /> Marcas
          </div>
          <ul className="divide-y divide-gray-100">
            {marcas.length === 0 && <li className="p-6 text-center text-sm text-gray-400">Sin marcas registradas</li>}
            {marcas.map(m => (
              <Fila key={m.id} activa={marcaSel?.id === m.id} onClick={() => setMarcaSel(m)}
                    onEdit={() => setEditando({ tipo: 'marca', item: m })} onDelete={() => eliminarMarca(m)}>
                {m.nombre}
              </Fila>
            ))}
          </ul>
        </div>

        {/* Columna Modelos */}
        <div>
          <div className="px-4 py-2.5 bg-gray-50/50 border-b border-gray-100">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
              <Monitor size={13} /> {marcaSel ? `Modelos de ${marcaSel.nombre}` : 'Modelos'}
            </span>
          </div>
          <ul className="divide-y divide-gray-100">
            {!marcaSel && <li className="p-6 text-center text-sm text-gray-400">Selecciona una marca</li>}
            {marcaSel && modelos.length === 0 && <li className="p-6 text-center text-sm text-gray-400">Sin modelos registrados</li>}
            {modelos.map(m => (
              <Fila key={m.id} onEdit={() => setEditando({ tipo: 'modelo', item: m })} onDelete={() => eliminarModelo(m)}>
                {m.nombre}
              </Fila>
            ))}
          </ul>
        </div>
      </div>

      <ModalAgregarMarcaModelo
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        marcas={marcas}
        api={api}
        onSuccess={() => {
          cargarMarcas();
          if (marcaSel) cargarModelos(marcaSel.id);
        }}
      />

      <ModalEditarMarcaModelo
        isOpen={!!editando}
        onClose={() => setEditando(null)}
        tipo={editando?.tipo}
        item={editando?.item}
        listaExistente={editando?.tipo === 'marca' ? marcas : modelos}
        marcaId={marcaSel?.id}
        api={api}
        onSuccess={() => {
          cargarMarcas();
          if (marcaSel) cargarModelos(marcaSel.id);
        }}
      />
    </div>
  );
};

export default CatalogoMarcasModelos;