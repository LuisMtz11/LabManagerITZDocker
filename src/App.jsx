import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from './context/AuthContext'; // Importamos el Contexto
import Home from "./pages/Home";
import Reports from "./pages/Reports";
import Settings from "./pages/Eventos";
import Navbar from "./components/NavBar";
import Inventory from "./pages/Inventory";
import Maintenance from './pages/Maintenance';
import Movements from './pages/Movements';
import Login from './pages/Login';
import Users from './pages/Users';
import CambiarPassword from './pages/CambiarPassword';
import { CustomAlertContainer } from './utils/alert';


const RutaProtegida = ({ children }) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-500">Cargando...</p>
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.requiere_cambio_password) {
    return <Navigate to="/cambiar-password" replace />;
  }
  return children;
};

// 2. LAYOUT WRAPPER (Se mantiene igual, muy bien ahí)
const LayoutWrapper = ({ children }) => {
  const location = useLocation();
  const esPantallaLogin = location.pathname === '/login';
  return (
    <div className="min-h-screen w-full bg-slate-50">
      {!esPantallaLogin && <Navbar />}
      <div key={location.pathname} className="animate-fade-in">
        {children}
      </div>
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      {/* 3. ENVOLVEMOS TODO CON EL PROVIDER */}
      <AuthProvider> 
        <LayoutWrapper>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cambiar-password" element={<CambiarPassword />} />
            <Route path="/" element={<RutaProtegida><Home /></RutaProtegida>} />
            <Route path="/inventory" element={<RutaProtegida><Inventory /></RutaProtegida>} />
            <Route path="/maintenance" element={<RutaProtegida><Maintenance /></RutaProtegida>} />
            <Route path="/movements" element={<RutaProtegida><Movements /></RutaProtegida>} />
            <Route path="/reports" element={<RutaProtegida><Reports /></RutaProtegida>} />
            <Route path="/eventos" element={<RutaProtegida><Settings /></RutaProtegida>} />
            <Route path="/users" element={<RutaProtegida><Users /></RutaProtegida>} />
            {/* Redirección por defecto si la ruta no existe */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </LayoutWrapper>
      </AuthProvider>
      <CustomAlertContainer />
    </BrowserRouter>
  );
}

export default App;