import { NavLink, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import {
  LayoutDashboard, Package, Wrench, HandCoins,
  Users, CalendarDays, FileText, Bell, LogOut, Menu, X,
} from "lucide-react";
import { usePermissions, ROL_INFO } from "../hooks/usePermissions";
import { useAuth } from "../context/AuthContext";
import CONFIG from "../config";
 
// permiso:   permiso que debe tener el usuario (null = cualquiera)
// ocultoPara: roles que NO ven la opción
const NAV_ITEMS = [
  { label: "Dashboard",     icon: LayoutDashboard, to: "/",           permiso: null },
  { label: "Inventario",    icon: Package,          to: "/inventory",  permiso: null },
  { label: "Movimientos",   icon: HandCoins,        to: "/movements",  permiso: null },
  { label: "Mantenimiento", icon: Wrench,           to: "/maintenance",permiso: "verMantenimiento" },
  { label: "Reportes",      icon: FileText,         to: "/reports",    permiso: "generarReportes" },
  { label: "Eventos",       icon: CalendarDays,     to: "/eventos",    permiso: null, ocultoPara: ["auxiliar"] },
  { label: "Usuarios",      icon: Users,            to: "/users",      permiso: "verModuloUsuarios" },
];
 
export default function Navbar() {
 const [confirmandoSalida, setConfirmandoSalida] = useState(false);
  const { can, rol, rolInfo } = usePermissions();
  const { user, logout } = useAuth();
  const [notifCount, setNotifCount] = useState(0);
  const [menuAbierto, setMenuAbierto] = useState(false);
 
const nombreCompleto = user?.nombre
  ? `${user.nombre} ${user.apellido_paterno}`
  : 'Usuario';
const initials = user?.nombre && user?.apellido_paterno
  ? (user.nombre[0] + user.apellido_paterno[0]).toUpperCase()
  : 'US';
 
  useEffect(() => {
    const fetchNotif = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await fetch(`${CONFIG.API_URL}/programa-mantenimiento/notificaciones`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setNotifCount(Array.isArray(data) ? data.length : 0);
        }
      } catch { /* silent */ }
    };
    fetchNotif();
  }, []);
 
 
const [menuVisible, setMenuVisible] = useState(false); // controla si sigue en el DOM
 
const toggleMenu = () => {
  if (menuAbierto) {
    // Cerrar: dispara la animación de salida, y hasta que termine, se desmonta
    setMenuAbierto(false);
    setTimeout(() => setMenuVisible(false), 200); // debe coincidir con la duración de la animación
  } else {
    // Abrir: se monta de inmediato y se dispara la animación de entrada
    setMenuVisible(true);
    setMenuAbierto(true);
  }
};
 
  // Cierra el menú móvil automáticamente si la pantalla crece (evita quedarse "abierto" al rotar/resize)
useEffect(() => {
  const handleResize = () => {
    if (window.innerWidth >= 768 && menuAbierto) {
      toggleMenu();
    }
  };
  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}, [menuAbierto]);
 
const confirmarLogout = () => {
  setConfirmandoSalida(false);
  logout();
};
 
  // Rol en minúsculas para comparar sin errores por mayúsculas
  const rolNormalizado = String(rol || '').toLowerCase();
 
  // Se ve si el usuario tiene el permiso y su rol no está en la lista de ocultos
  const itemsVisibles = NAV_ITEMS.filter(item =>
    (item.permiso === null || can(item.permiso)) &&
    !(item.ocultoPara && item.ocultoPara.includes(rolNormalizado))
  );
 
  const rolBg    = rol === 'admin' ? '#ede9fe' : rol === 'servicio' ? '#dbeafe' : '#f1f5f9';
  const rolColor = rol === 'admin' ? '#6d28d9' : rol === 'servicio' ? '#1d4ed8' : '#475569';
  const avatarBg = rol === 'admin' ? '#7c3aed' : rol === 'servicio' ? '#2563eb' : '#64748b';
 
  return (
    <div style={{ fontFamily: "Segoe UI, system-ui, sans-serif", width: "100%" }}>
 
      {/* ── Banda decorativa superior ── */}
      <div style={{ display: "flex", alignItems: "stretch", height: "48px", overflow: "visible", position: "relative", zIndex: 2, marginBottom: "10px" }}>
        <div
          className="bg-white flex items-center gap-2 sm:gap-2.5 px-3 sm:px-6 shrink-0 relative top-[15px] z-[3] rounded-br max-w-[calc(100%-24px)]"
        >
          <div className="bg-blue-600 rounded-lg w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center text-white font-bold text-base sm:text-xl shrink-0">
            LC
          </div>
          <span className="font-extrabold text-base sm:text-xl text-[#0d1f3c] whitespace-nowrap truncate">
            Laboratorio de Cómputo
          </span>
        </div>
        <div className="hidden md:block" style={{
          flex: 1, backgroundColor: "#0d1f3c",
          position: "relative", overflow: "hidden",
          clipPath: "polygon(30px 0%, 100% 0%, 100% 100%, 0% 100%)",
        }}>
          <div style={{
            position: "absolute", top: 0, right: 0, width: "60%", height: "100%",
            background: "linear-gradient(135deg, transparent 30%, #1a3a6e 30%, #1a3a6e 58%, transparent 58%)",
            opacity: 0.85,
          }} />
          <div style={{
            position: "absolute", top: 0, right: 0, width: "100%", height: "100%",
            background: "linear-gradient(135deg, transparent 62%, #3b6fd4 62%, #3b6fd4 100%)",
            opacity: 0.9,
          }} />
        </div>
        {/* En móvil, la banda diagonal se reemplaza por fondo sólido para no chocar con el botón hamburguesa */}
        <div className="md:hidden" style={{ flex: 1, backgroundColor: "#0d1f3c" }} />
      </div>
 
      {/* ── Barra de navegación ── */}
      <div style={{
        backgroundColor: "white",
        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        position: "relative", zIndex: 1,
      }}>
        <div className="flex items-center justify-between h-12 px-4 md:px-8">
 
          {/* Links de navegación — ocultos en móvil, visibles desde md hacia arriba */}
          <div className="hidden md:flex items-center h-12 gap-0.5 flex-1 justify-center">
            {itemsVisibles.map(({ label, icon: Icon, to }) => (
              <NavLink
                key={to} to={to} end={to === "/"}
                style={({ isActive }) => ({
                  display: "flex", alignItems: "center", gap: "6px",
                  padding: "0 16px", height: "100%",
                  fontSize: "13px",
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? "#2563eb" : "#4b5563",
                  backgroundColor: "transparent",
                  border: "none",
                  borderBottom: isActive ? "2.5px solid #2563eb" : "2.5px solid transparent",
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                  transition: "all 0.15s ease",
                  boxSizing: "border-box",
                })}
              >
                <Icon size={15} strokeWidth={2} />
                {label}
              </NavLink>
            ))}
          </div>
 
          {/* Botón hamburguesa — solo visible en móvil */}
          <button
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            onClick={toggleMenu}
            aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuAbierto}
          >
            {menuAbierto ? <X size={20} /> : <Menu size={20} />}
          </button>
 
          {/* Zona derecha: usuario + logout */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexShrink: 0 }}>
 
            {/* Notificaciones */}
            <div style={{ position: "relative", cursor: "pointer" }} title={notifCount > 0 ? `${notifCount} programa${notifCount > 1 ? 's' : ''} de mantenimiento próximo${notifCount > 1 ? 's' : ''}` : 'Sin alertas'}>
              <Bell size={18} color={notifCount > 0 ? "#f59e0b" : "#6b7280"} strokeWidth={1.8} />
              {notifCount > 0 && (
                <span style={{
                  position: "absolute", top: "-5px", right: "-6px",
                  minWidth: "14px", height: "14px",
                  backgroundColor: "#ef4444", borderRadius: "99px",
                  border: "1.5px solid white",
                  fontSize: "9px", fontWeight: 700, color: "white",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  padding: "0 2px",
                }}>
                  {notifCount}
                </span>
              )}
            </div>
 
            {/* Info del usuario — se oculta en pantallas muy chicas para dar espacio */}
            <div className="hidden sm:block" style={{ textAlign: "right" }}>
              <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#111827", lineHeight: 1.3 }}>
                {nombreCompleto}
              </p>
              <span style={{
                fontSize: "10px", fontWeight: 700, lineHeight: 1,
                padding: "1px 6px", borderRadius: "99px",
                display: "inline-block",
                backgroundColor: rolBg,
                color: rolColor,
              }}>
                {rolInfo.label}
              </span>
            </div>
 
            {/* Avatar */}
            <div style={{
              width: "34px", height: "34px", borderRadius: "8px",
              backgroundColor: avatarBg,
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "white", fontWeight: 700, fontSize: "12px", flexShrink: 0,
            }}>
              {initials}
            </div>
 
            <div className="hidden sm:block" style={{ width: "1px", height: "24px", backgroundColor: "#e5e7eb" }} />
 
            {/* Botón logout — en móvil solo el ícono, sin el texto "Salir" */}
<div className="relative">
  <button
    onClick={() => setConfirmandoSalida(v => !v)}
    title="Cerrar Sesión"
    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-red-500 border border-red-100 bg-red-50 hover:bg-red-100 transition-colors text-xs font-semibold"
  >
    <LogOut size={14} strokeWidth={2.5} />
    <span className="hidden sm:inline">Salir</span>
  </button>
 
  {confirmandoSalida && (
    <>
      {/* Overlay invisible para cerrar el dropdown al hacer clic fuera */}
      <div
        className="fixed inset-0 z-10"
        onClick={() => setConfirmandoSalida(false)}
      />
      <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-lg shadow-lg border border-slate-200 z-20 animate-fade-in overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <p className="text-sm font-semibold text-slate-800">¿Cerrar sesión?</p>
          <p className="text-xs text-slate-500 mt-0.5">Tendrás que volver a ingresar tus credenciales.</p>
        </div>
        <div className="flex">
          <button
            onClick={() => setConfirmandoSalida(false)}
            className="flex-1 px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors border-r border-slate-100"
          >
            Cancelar
          </button>
          <button
            onClick={confirmarLogout}
            className="flex-1 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </>
  )}
</div>
          </div>
        </div>
 
        {/* ── Drawer desplegable móvil (< md) ── */}
        {menuVisible && (
          <>
            <div
              className="md:hidden fixed inset-0 bg-slate-900/35 z-30 backdrop-blur-[1px]"
              onClick={toggleMenu}
            />
            <div className={`md:hidden fixed inset-y-0 left-0 w-72 max-w-[82vw] bg-white shadow-2xl z-40 flex flex-col ${menuAbierto ? 'animate-fade-in' : 'opacity-0 pointer-events-none'}`}>
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#0d1f3c] text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-sm shrink-0">
                    LC
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{nombreCompleto}</p>
                    <p className="text-[11px] text-blue-200">{rolInfo.label}</p>
                  </div>
                </div>
                <button
                  onClick={toggleMenu}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Cerrar menú"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-2">
                {itemsVisibles.map(({ label, icon: Icon, to }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === "/"}
                    onClick={toggleMenu}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-5 py-3 text-sm transition-colors ${
                        isActive
                          ? 'bg-blue-50 text-blue-600 font-semibold border-l-4 border-blue-600'
                          : 'text-slate-600 border-l-4 border-transparent hover:bg-slate-50'
                      }`
                    }
                  >
                    <Icon size={17} strokeWidth={2} />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}