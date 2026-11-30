// Colores de la insignia de estado de una solicitud de evento
export const ESTADO_EVENTO_STYLE = {
  Pendiente:  'bg-amber-50  text-amber-700  border-amber-200',
  Aprobada:   'bg-green-50  text-green-700  border-green-200',
  Rechazada:  'bg-red-50    text-red-700    border-red-200',
  Finalizada: 'bg-slate-100 text-slate-500  border-slate-200',
};
 
// Las fechas llegan como 'YYYY-MM-DD' (o ISO). new Date('YYYY-MM-DD') se interpreta en UTC
// y en México mostraría un día antes, por eso se toma solo la parte de fecha y se lee como local.
const aFechaLocal = (d) => new Date(`${String(d).slice(0, 10)}T00:00:00`);
 
export const formatDate = (d) => (d
  ? aFechaLocal(d).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
  : '');
 
export const formatDateCorta = (d) => (d
  ? aFechaLocal(d).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })
  : '');
 
// Clases repetidas en los formularios
export const inputCls =
  'w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all';
 
export const labelCls =
  'block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5';
 