import React from 'react';
import { Search, FilterX, MapPin, Activity } from 'lucide-react';

const InventoryFilters = ({ 
  busqueda, setBusqueda, 
  filtroMarca, setFiltroMarca, 
  filtroEstado, setFiltroEstado,
  filtroArea, setFiltroArea,
  filtroUbi, setFiltroUbi,
  marcas = [], 
  areas = [], 
  ubis = [], 
  reset 
}) => {
  return (
    <div className="p-4 border-b border-gray-100 bg-white space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        
        {/* Búsqueda Omnicanal */}
        <div className="relative w-full lg:flex-1 lg:max-w-md">
          <Search size={18} className="absolute inset-y-0 left-3 my-auto text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por ID, SCOMP o Serie..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
          />
        </div>

        {/* Contenedor de Selects */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 w-full lg:w-auto">
          
          {/* FILTRO DE ESTADO (Agregado) */}
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-gray-400 uppercase ml-1 mb-1 font-sans">Estado</span>
            <div className="relative">
            <select 
              value={filtroEstado} 
              onChange={(e) => setFiltroEstado(e.target.value)} 
              className="border border-gray-200 text-sm rounded-lg pl-3 pr-8 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500 appearance-none min-w-[120px]"
            >
              <option value="Todos">Todos</option>
              <option value="Activo">Activo</option>
              <option value="En mantenimiento">En mantenimiento</option>
              <option value="Inactivo">Inactivo</option>
              <option value="Baja">Baja</option>
              <option value="Extraviado">Extraviado</option>
              <option value="En Evento">En Evento</option>
            </select>
              <Activity size={14} className="absolute right-2.5 top-2.5 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Marca (Dinámica) */}
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-gray-400 uppercase ml-1 mb-1 font-sans">Marca</span>
            <select 
              value={filtroMarca} 
              onChange={(e) => setFiltroMarca(e.target.value)} 
              className="border border-gray-200 text-sm rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              {marcas.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          {/* Área Asignada */}
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-gray-400 uppercase ml-1 mb-1 font-sans">Area</span>
            <select 
              value={filtroArea} 
              onChange={(e) => setFiltroArea(e.target.value)} 
              className="border border-gray-200 text-sm rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          {/* Ubicación Física */}
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-gray-400 uppercase ml-1 mb-1 font-sans">Ubicación</span>
            <div className="relative">
              <select 
                value={filtroUbi} 
                onChange={(e) => setFiltroUbi(e.target.value)} 
                className="border border-gray-200 text-sm rounded-lg pl-3 pr-8 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
              >
                {ubis.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
              <MapPin size={14} className="absolute right-2.5 top-2.5 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <button 
            onClick={reset} 
            className="sm:mt-5 p-2 border border-gray-200 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors self-start sm:self-auto"
          >
            <FilterX size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default InventoryFilters;