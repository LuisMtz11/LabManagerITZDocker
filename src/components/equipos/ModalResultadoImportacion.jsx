import React from 'react';
import { X, CheckCircle, AlertTriangle, FileSpreadsheet } from 'lucide-react';

const ModalResultadoImportacion = ({ resultado, onClose, identificadorLabel = 'ID SCOMP' }) => {
  if (!resultado) return null;

  const { totalFilas = 0, insertados = 0, erroresCount = 0, errores = [] } = resultado;
  const sinErrores = erroresCount === 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 font-sans backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg sm:max-w-2xl mx-4 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${sinErrores ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-800">Resumen de Importación</h2>
              <p className="text-xs text-gray-500">Se procesaron {totalFilas} filas del archivo Excel.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-lg transition-colors"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-3 p-4 rounded-xl border border-green-200 bg-green-50/60">
              <CheckCircle className="text-green-600 shrink-0" size={22} />
              <div>
                <p className="text-xs font-semibold text-green-800 uppercase tracking-wide">Importados</p>
                <p className="text-2xl font-bold text-green-700">{insertados}</p>
              </div>
            </div>

            <div
              className={`flex items-center gap-3 p-4 rounded-xl border ${
                erroresCount > 0
                  ? 'border-red-200 bg-red-50/60'
                  : 'border-gray-200 bg-gray-50/60'
              }`}
            >
              <AlertTriangle
                className={`shrink-0 ${erroresCount > 0 ? 'text-red-600' : 'text-gray-400'}`}
                size={22}
              />
              <div>
                <p
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    erroresCount > 0 ? 'text-red-800' : 'text-gray-500'
                  }`}
                >
                  Filas con error
                </p>
                <p className={`text-2xl font-bold ${erroresCount > 0 ? 'text-red-700' : 'text-gray-700'}`}>
                  {erroresCount}
                </p>
              </div>
            </div>
          </div>

          {errores.length > 0 ? (
            <div>
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                Detalle de errores por fila
              </h3>
              <div className="border border-gray-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase border-b border-gray-200 sticky top-0">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold w-20">Fila</th>
                      <th className="px-3 py-2.5 font-semibold w-32">{identificadorLabel}</th>
                      <th className="px-3 py-2.5 font-semibold">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {errores.map((err, idx) => (
                      <tr key={`${err.fila}-${idx}`} className="hover:bg-red-50/40">
                        <td className="px-3 py-2 font-bold text-gray-700">#{err.fila}</td>
                        <td className="px-3 py-2 font-mono text-gray-600">{err.id_scomp || err.codigo || '-'}</td>
                        <td className="px-3 py-2 text-red-700">{err.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-green-50 border border-green-100 text-sm text-green-800">
              Todos los registros se importaron correctamente sin errores.
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModalResultadoImportacion;
