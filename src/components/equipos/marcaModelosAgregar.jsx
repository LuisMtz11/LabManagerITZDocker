import React, { useState } from 'react';
import { X, Box } from 'lucide-react';
import CONFIG from '../../config';
import Swal from '../../utils/alert';

export default function ModalAgregarMarca({ isOpen, onClose, onSuccess }) {
  const [nombre, setNombre] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${CONFIG.API_URL}/marcas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ nombre })
      });

      if (res.ok) {
        Swal.fire({ icon: 'success', title: 'Marca Guardada', timer: 1500, showConfirmButton: false });
        setNombre('');
        onSuccess();
        onClose();
      } else {
        const data = await res.json();
        Swal.fire({ icon: 'error', title: 'Error', text: data.error || 'Error al guardar' });
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error de conexión' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><Box size={18} className="text-blue-600"/> Agregar Marca</h2>
          <button onClick={onClose} className="text-gray-400 hover:bg-gray-100 p-1.5 rounded-lg"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Nombre de la Marca *</label>
            <input type="text" required placeholder="Ej. Dell, HP, Apple" value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-50 border border-gray-300 rounded-lg">Cancelar</button>
            <button type="submit" disabled={loading} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-70">
              {loading ? 'Guardando...' : 'Guardar Marca'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}