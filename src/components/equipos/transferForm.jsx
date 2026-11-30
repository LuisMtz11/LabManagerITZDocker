import { useState, useEffect } from "react";
import CONFIG from "../../config";
import Swal from "../../utils/alert";

export default function TransferForm() {
  // Estados
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState([]);
  const [loading, setLoading] = useState(false);
  const [areas, setAreas] = useState([]);
  const [cargandoAreas, setCargandoAreas] = useState(true);

  // Cargar laboratorios al montar
  useEffect(() => {
    obtenerAreas();
  }, []);

  const obtenerAreas = async () => {
    try {
      setCargandoAreas(true);
      const token = localStorage.getItem("token");

      const res = await fetch(`${CONFIG.API_URL}/areas`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (res.ok) {
        setAreas(data);
      } else {
        Swal.fire("Error", data.error || "No se pudieron cargar los laboratorios", "error");
      }
    } catch (error) {
      console.error("Error cargando áreas:", error);
      Swal.fire("Error", "Error de conexión al cargar laboratorios", "error");
    } finally {
      setCargandoAreas(false);
    }
  };

  // Búsqueda de equipos por ID o QR
  const buscarEquipo = async () => {
    if (!busqueda) return;

    try {
      const token = localStorage.getItem("token");

      // El endpoint /equipos acepta query param ?search
      const res = await fetch(
        `${CONFIG.API_URL}/equipos?search=${encodeURIComponent(busqueda)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const data = await res.json();

      if (res.ok) {
        // Asumimos que data es un array de equipos (puede venir en data.equipos si está paginado)
        setResultados(Array.isArray(data) ? data : data.equipos || []);
      } else {
        Swal.fire("Error", data.error || "Error en la búsqueda", "error");
      }
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "No se pudo conectar con el servidor", "error");
    }
  };

  // Eliminar equipo de la lista de seleccionados
  const eliminarEquipo = (id) => {
    setResultados(resultados.filter((eq) => eq.id !== id));
  };

  // Manejar tecla Enter en el buscador
  const manejarEnter = (e) => {
    if (e.key === "Enter") buscarEquipo();
  };

  // Enviar transferencia
  const transferir = async () => {
    if (!origen || !destino) {
      return Swal.fire("Error", "Selecciona laboratorio origen y destino", "warning");
    }
    if (origen === destino) {
      return Swal.fire("Error", "Origen y destino no pueden ser iguales", "warning");
    }
    if (resultados.length === 0) {
      return Swal.fire("Error", "No hay equipos seleccionados para transferir", "warning");
    }

    try {
      setLoading(true);
      const token = localStorage.getItem("token");

      const res = await fetch(`${CONFIG.API_URL}/movimientos/transferir`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          origen,
          destino,
          equipos: resultados.map((e) => e.id),
        }),
      });

      const data = await res.json();

      if (res.ok) {
        Swal.fire("Éxito", "Transferencia realizada correctamente", "success");
        // Limpiar después de transferir
        setResultados([]);
        setBusqueda("");
      } else {
        Swal.fire("Error", data.error || "Error en la transferencia", "error");
      }
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Error de conexión con el servidor", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-5 rounded-xl shadow border border-gray-100">
      <h3 className="text-lg font-bold mb-4">Transferir Equipos</h3>

      {/* Selectores de laboratorio */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <select
          value={origen}
          onChange={(e) => setOrigen(e.target.value)}
          className="border p-2 rounded-lg"
          disabled={cargandoAreas}
        >
          <option value="">Origen</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </select>

        <select
          value={destino}
          onChange={(e) => setDestino(e.target.value)}
          className="border p-2 rounded-lg"
          disabled={cargandoAreas}
        >
          <option value="">Destino</option>
          {areas
            .filter((a) => a.id !== origen)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
        </select>
      </div>

      {/* Buscador */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Buscar por ID o QR"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onKeyDown={manejarEnter}
          className="border p-2 rounded-lg flex-1"
        />
        <button
          onClick={buscarEquipo}
          className="bg-blue-600 text-white px-4 rounded-lg hover:bg-blue-700 transition"
        >
          Buscar
        </button>
      </div>

      {/* Lista de equipos encontrados */}
      <div className="mb-4 max-h-60 overflow-y-auto">
        {resultados.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No hay equipos agregados
          </p>
        ) : (
          resultados.map((eq) => (
            <div
              key={eq.id}
              className="flex justify-between items-center border p-2 rounded mb-2 bg-gray-50"
            >
              <div>
                <span className="font-medium">{eq.id_scomp}</span> - {eq.marca}
                {eq.modelo && ` (${eq.modelo})`}
              </div>
              <button
                onClick={() => eliminarEquipo(eq.id)}
                className="text-red-600 hover:text-red-800 text-sm"
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>

      {/* Botón de transferir */}
      <button
        onClick={transferir}
        disabled={loading}
        className={`w-full py-2 rounded-lg text-white font-semibold ${
          loading
            ? "bg-green-400 cursor-not-allowed"
            : "bg-green-600 hover:bg-green-700"
        } transition`}
      >
        {loading ? "Procesando..." : "Transferir"}
      </button>
    </div>
  );
}