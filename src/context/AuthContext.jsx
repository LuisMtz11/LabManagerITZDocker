import { createContext, useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosConfig';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const validarSesion = async () => {
      const savedToken = localStorage.getItem('token');

      if (!savedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await api.get('/me');
        setUser(res.data.usuario);
        setToken(savedToken);
      } catch (error) {
        localStorage.clear();
        setUser(null);
        setToken(null);
      } finally {
        setIsLoading(false);
      }
    };

    validarSesion();
  }, []);

  const logout = () => {
    localStorage.clear();
    setToken(null);
    setUser(null);
    navigate('/login');
  };

  const refreshUser = async () => {
  try {
    const res = await api.get('/me');
    setUser(res.data.usuario);
  } catch (error) {
    // Si falla (token inválido), el interceptor de axios ya maneja el logout
  }
};

  return (
    <AuthContext.Provider value={{ user, token, logout,refreshUser, isAuthenticated: !!token, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);