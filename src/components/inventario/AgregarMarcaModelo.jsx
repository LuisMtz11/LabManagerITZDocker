import React, { useState } from 'react';
import { X, Tag, Monitor } from 'lucide-react';

const inputCls = 'w-full px-3 py-2.5 border-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all';

const ModalAgregarMarcaModelo = ({ isOpen, onClose, marcas, api, onSuccess }) => {
  const [modoMarca, setModoMarca] = useState('existente'); // 'existente' | 'nueva'
  const [marcaId, setMarcaId] = useState('');
  const [marcaNueva, setMarcaNueva] = useState('');
  const [modeloNombre, setModeloNombre] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const reset = () => {
    setModoMarca('existente');
    setMarcaId('');
    setMarcaNueva('');
    setModeloNombre('');
    setError(null);
  };

  const cerrar = () => { reset(); onClose(); };

 const handleSubmit = async (e) => {
  e.preventDefault();
  setError(null);

  if (modoMarca === 'existente' && !marcaId) {
    setError('Selecciona una marca');
    return;
  }
  if (modoMarca === 'nueva' && !marcaNueva.trim()) {
    setError('Escribe el nombre de la nueva marca');
    return;
  }
  if (!modeloNombre.trim()) {
    setError('El nombre del modelo es obligatorio');
    return;
  }

  const marcaNuevaMay = marcaNueva.trim().toUpperCase();
  const modeloMay = modeloNombre.trim().toUpperCase();

  // Evita duplicados de marca nueva contra las ya existentes
  if (modoMarca === 'nueva' && marcas.some(m => m.nombre.toUpperCase() === marcaNuevaMay)) {
    setError('Ya existe una marca con ese nombre.');
    return;
  }

  setSaving(true);
  try {
    let idMarca = marcaId;

    if (modoMarca === 'nueva') {
      const nuevaMarca = await api('/marcas', 'POST', { nombre: marcaNuevaMay });
      idMarca = nuevaMarca.id;
    }

    await api('/modelos', 'POST', { nombre: modeloMay, marca_id: idMarca });

    onSuccess();
    cerrar();
  } catch (err) {
    setError(err.message);
  } finally {
    setSaving(false);
  }
};

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-800">Agregar marca y modelo</h2>
          <button onClick={cerrar} className="text-gray-400 hover:bg-gray-100 p-2 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {error}
            </div>
          )}

          {/* Marca */}
          <div className="mb-5">
            <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
              <Tag size={14} className="text-blue-600" /> Marca
            </label>

            <div className="flex gap-2 mb-3 text-xs">
              <button
                type="button"
                onClick={() => setModoMarca('existente')}
                className={`px-3 py-1.5 rounded-lg border ${modoMarca === 'existente' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600'}`}
              >
                Marca existente
              </button>
              <button
                type="button"
                onClick={() => setModoMarca('nueva')}
                className={`px-3 py-1.5 rounded-lg border ${modoMarca === 'nueva' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600'}`}
              >
                Nueva marca
              </button>
            </div>

            {modoMarca === 'existente' ? (
              <select
                value={marcaId}
                onChange={e => setMarcaId(e.target.value)}
                className={`${inputCls} border-gray-300 bg-white focus:border-blue-500`}
              >
                <option value="">Selecciona una marca</option>
                {marcas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </select>
            ) : (
                <input
                type="text"
                value={marcaNueva}
                onChange={e => setMarcaNueva(e.target.value.toUpperCase())}
                placeholder="Ej. DELL"
                className={`${inputCls} border-gray-300 focus:border-blue-500`}
                />
            )}
          </div>

          {/* Modelo */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
              <Monitor size={14} className="text-gray-600" /> Modelo
            </label>
            <input
            type="text"
            value={modeloNombre}
            onChange={e => setModeloNombre(e.target.value.toUpperCase())}
            placeholder="Ej. OPTIPLEX 7070"
            className={`${inputCls} border-gray-300 focus:border-blue-500`}
            />
          </div>

          <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button type="button" onClick={cerrar} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-70">
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalAgregarMarcaModelo;