import React, { useState, useEffect } from 'react';
import { X, Tag, Monitor } from 'lucide-react';

const inputCls = 'w-full px-3 py-2.5 border-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all';

// tipo: 'marca' | 'modelo'
const ModalEditarMarcaModelo = ({ isOpen, onClose, tipo, item, listaExistente, marcaId, api, onSuccess }) => {
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && item) {
      setNombre(item.nombre);
      setError(null);
    }
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const esMarca = tipo === 'marca';
  const Icono = esMarca ? Tag : Monitor;
  const titulo = esMarca ? 'Editar marca' : 'Editar modelo';


const handleSubmit = async (e) => {
  e.preventDefault();
  setError(null);

  const nombreLimpio = nombre.trim().toUpperCase();
  if (!nombreLimpio) {
    setError('El nombre es obligatorio');
    return;
  }

  const yaExiste = listaExistente.some(
    x => x.id !== item.id && x.nombre.toUpperCase() === nombreLimpio
  );
  if (yaExiste) {
    setError(esMarca
      ? 'Ya existe una marca con ese nombre.'
      : 'Ya existe un modelo con ese nombre para esta marca.');
    return;
  }

  if (nombreLimpio === item.nombre.toUpperCase()) {
    onClose();
    return;
  }

  setSaving(true);
  try {
    const body = esMarca
      ? { nombre: nombreLimpio }
      : { nombre: nombreLimpio, marca_id: marcaId };

    await api(`/${esMarca ? 'marcas' : 'modelos'}/${item.id}`, 'PUT', body);
    onSuccess();
    onClose();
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
          <h2 className="text-xl font-bold text-gray-800">{titulo}</h2>
          <button onClick={onClose} className="text-gray-400 hover:bg-gray-100 p-2 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {error}
            </div>
          )}

          <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
            <Icono size={14} className="text-blue-600" />
            Nombre
          </label>
            <input
            type="text"
            value={nombre}
            onChange={e => setNombre(e.target.value.toUpperCase())}
            autoFocus
            className={`${inputCls} ${error ? 'border-red-400' : 'border-gray-300 focus:border-blue-500'}`}
            />

          <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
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

export default ModalEditarMarcaModelo;