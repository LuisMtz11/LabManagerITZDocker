import CONFIG from '../../config';
import { useAuth } from '../../context/AuthContext'
// fetch con la URL base y el token ya puestos.
// Uso: authFetch('/eventos') o authFetch('/eventos', { method: 'POST', body: JSON.stringify(datos) })
export const authFetch = (path, options = {}) => {
  const token = localStorage.getItem('token');
  return fetch(`${CONFIG.API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
};
 
; // Ajusta tu ruta

export const useRol = () => {
  const { user } = useAuth();
  return user?.rol || null;
};