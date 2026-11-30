import React, { useState } from 'react';
import SeleccionEquipo from '../maintenance/SeleccionEquipo';
import DetalleMantenimiento from '../maintenance/Detallemanteniminento';
 
// Contenedor: solo decide qué vista mostrar.
// Conserva el nombre del archivo original, así el router no necesita cambios.
const MaintenanceDetailPage = () => {
  const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);
 
  return equipoSeleccionado ? (
    <DetalleMantenimiento
      key={equipoSeleccionado.id_scomp}
      equipoBase={equipoSeleccionado}
      onVolver={() => setEquipoSeleccionado(null)}
    />
  ) : (
    <SeleccionEquipo onSeleccionar={setEquipoSeleccionado} />
  );
};
 
export default MaintenanceDetailPage;
 