import React, { useState, useEffect } from 'react';
import CONFIG from '../config.js';
import { LogIn, User, Lock, Eye, EyeOff, ShieldOff, Clock } from 'lucide-react';
import logo from '../assets/logo.jpg'; // ajusta la ruta según dónde esté el archivo

const BLOQUEO_KEY  = 'loginBloqueadoHasta';
const BLOQUEO_MINS = 5;


const Login = () => {
  const [numeroControl, setNumeroControl] = useState('');
  const [password, setPassword]         = useState('');
  const [isLoading, setIsLoading]       = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loadingText, setLoadingText] = useState('Verificando...');
  /* ── Estado de bloqueo ── */
  const [bloqueadoHasta, setBloqueadoHasta] = useState(null);
  const [tiempoRestante, setTiempoRestante] = useState('');

  
  const [loginError, setLoginError] = useState('');
  const [remaining, setRemaining] = useState(null);

  /* Al montar: revisar si hay un bloqueo activo guardado */
  useEffect(() => {
    const stored = localStorage.getItem(BLOQUEO_KEY);
    if (stored) {
      const hasta = parseInt(stored, 10);
      if (hasta > Date.now()) {
        setBloqueadoHasta(hasta);
      } else {
        localStorage.removeItem(BLOQUEO_KEY);
      }
    }
  }, []);

  /* Countdown mientras está bloqueado */
  useEffect(() => {
    if (!bloqueadoHasta) return;

    const tick = () => {
      const diff = bloqueadoHasta - Date.now();
      if (diff <= 0) {
        setBloqueadoHasta(null);
        setTiempoRestante('');
        localStorage.removeItem(BLOQUEO_KEY);
        return;
      }
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTiempoRestante(`${m}:${s.toString().padStart(2, '0')}`);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [bloqueadoHasta]);

const handleLogin = async (e) => {
  e.preventDefault();
  if (bloqueadoHasta) return;
  setLoginError('');
  setIsLoading(true);
  setLoadingText('Verificando...');

  try {
    const response = await fetch(`${CONFIG.API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero_control: numeroControl, password }), // antes: { username, password }
    });

    const data = await response.json();

    /* ── Bloqueado por demasiados intentos ── */
    if (response.status === 429) {
      const hasta = Date.now() + BLOQUEO_MINS * 60 * 1000;
      localStorage.setItem(BLOQUEO_KEY, hasta.toString());
      setBloqueadoHasta(hasta);
      setIsLoading(false);
      return;
    }

    if (response.ok) {
      localStorage.setItem('token', data.token);
      localStorage.removeItem(BLOQUEO_KEY);
      setBloqueadoHasta(null);
      setLoadingText('Ingresando...');

      if (data.usuario.requiere_cambio_password) {
        window.location.href = '/cambiar-password';
        return;
      }

      sessionStorage.setItem('bienvenida', data.usuario.nombre);
      window.location.href = '/';
      return; // evita que el finally corra antes de la redirección

    } else {
      const rem = typeof data.restantes === 'number' ? data.restantes : null;
      setRemaining(rem);
      setLoginError(data.error || 'Usuario o contraseña incorrectos.');
      setIsLoading(false);
}
    } catch {
      setLoginError('No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
      setIsLoading(false);
    }
};

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans overflow-hidden">

      {/* ── Panel izquierdo decorativo ── */}
      <div className="hidden lg:flex flex-col justify-between w-[55%] relative p-12 overflow-hidden">
        {/* Fondo con grid sutil */}
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: '#0f172a',
            backgroundImage: `
              linear-gradient(rgba(37,99,235,0.08) 1px, transparent 1px),
              linear-gradient(90deg, rgba(37,99,235,0.08) 1px, transparent 1px)
            `,
            backgroundSize: '48px 48px',
          }}
        />

        {/* Blob decorativo */}
        <div
          className="absolute top-[-120px] left-[-80px] w-[520px] h-[520px] rounded-full opacity-20 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, #3b82f6 0%, transparent 70%)',
            filter: 'blur(60px)',
          }}
        />
        <div
          className="absolute bottom-[-80px] right-[-60px] w-[380px] h-[380px] rounded-full opacity-10 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <img src={logo} alt="Logo ITZ"className="w-13 h-13 rounded-lg shadow-lg shadow-blue-900/50 object-cover"
          />
          <span className="text-white font-bold text-lg tracking-tight">Centro de Cómputo</span>
        </div>

        {/* Copy central */}
        <div className="relative space-y-6">
          <h2 className="text-4xl font-extrabold text-white leading-tight tracking-tight">
            Sistema de Gestión de Servicios <br />
            <span className="text-blue-400">para Equipos de Cómputo</span>
          </h2>
            <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-px bg-blue-500" />
            <span className="text-blue-400 text-xs font-semibold uppercase tracking-widest">
              Control de equipos y areas
            </span>
          </div>
          <p className="text-slate-400 text-sm leading-relaxed max-w-sm">
            Inventario, mantenimiento y movimientos de equipos en un solo lugar.
            Trazabilidad completa para cada activo tecnológico.
          </p>

          {/* Mini stats */}
          <div className="flex gap-8 pt-4">
            {[
              { label: 'Equipos', value: 'Registrados' },
              { label: 'Áreas', value: 'Monitoreadas' },
              { label: 'Historial', value: 'Completo' },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-white font-bold text-sm">{s.label}</p>
                <p className="text-slate-500 text-xs">{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer izquierdo */}
        <div className="relative">
          <p className="text-slate-600 text-xs">
            Instituto Tecnológico de Zacatepec · ISC
          </p>
        </div>
      </div>

      {/* ── Panel derecho — formulario ── */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white relative">
        {/* Línea divisoria sutil */}
        <div className="hidden lg:block absolute left-0 top-12 bottom-12 w-px bg-gray-100" />

        <div className="w-full max-w-sm">

          {/* Logo móvil (solo visible en pantallas pequeñas) */}
          <div className="flex lg:hidden items-center gap-2 mb-10 justify-center">
            <img src={logo} alt="Logo ITZ"className="w-13 h-13 rounded-lg shadow-lg shadow-blue-900/50 object-cover"/>
            <span className="text-gray-800 font-bold text-lg">Centro de Cómputo</span>
          </div>

          {/* Encabezado */}
          <div className="mb-8">
            <h1 className="text-center text-2xl font-extrabold text-gray-900 tracking-tight">
              Iniciar sesión
            </h1>
            <p className="text-center text-gray-400 text-sm mt-1">
              Ingresa tus credenciales para continuar
            </p>
          </div>

          {/* ── Pantalla de bloqueo ── */}
          {bloqueadoHasta ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-red-50 flex items-center justify-center">
                <ShieldOff size={28} className="text-red-500" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-800">Acceso bloqueado</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Superaste el límite de {5} intentos fallidos.
                </p>
              </div>
              <div className="bg-red-50 border border-red-100 rounded-xl px-6 py-4 inline-flex flex-col items-center gap-1">
                <div className="flex items-center gap-2 text-red-600">
                  <Clock size={5} />
                  <span className="text-xs font-semibold uppercase tracking-wider">Tiempo restante</span>
                </div>
                <span className="text-3xl font-mono font-bold text-red-600">{tiempoRestante}</span>
              </div>
              <p className="text-xs text-gray-400">
                Podrás volver a intentarlo en {BLOQUEO_MINS} minutos.
              </p>
            </div>
          ) : (

          /* ── Formulario ── */
          <form onSubmit={handleLogin} className="space-y-5">

            {/* Campo usuario */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Número de control
              </label>
              <div className="relative">
                <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  name="numeroControl"
                  value={numeroControl}
                  onChange={(e) => setNumeroControl(e.target.value)}
                  placeholder="Ej. 26090600"
                  required
                  maxLength={9}
                  className="w-full pl-9 pr-3.5 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                />
              </div>
            </div>

            {/* Campo contraseña */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-800 placeholder-gray-300 bg-gray-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Botón */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold text-white shadow-md shadow-blue-100 transition-all
                ${isLoading
                  ? 'bg-blue-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98]'
                }`}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  {loadingText}
                </>
              ) : (
                <>
                  <LogIn size={16} />
                  Ingresar al sistema
                </>
              )}
            </button>
            {loginError && (
              <div
                key={loginError} // fuerza que la animación se re-dispare si el mensaje cambia
                className="mt-3 bg-red-50 border border-red-200 rounded-lg px-4 py-3 animate-slide-down"
              >
                <p className="text-sm text-red-700">{loginError}</p>
                  {remaining !== null && remaining <= 1 && (
                    <p className="mt-1 text-sm font-semibold text-orange-600">
                       Te queda <strong>{remaining}</strong> intento{remaining === 1 ? '' : 's'} antes de ser bloqueado.
                    </p>
                  )}
              </div>
            )}

          </form>

          )} {/* fin condicional bloqueado / formulario */}

          {/* Footer */}
          <p className="text-center text-xs text-gray-300 mt-10">
            Instituto Tecnológico de Zacatepec &nbsp;·&nbsp; ISC
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;