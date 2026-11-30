import CONFIG from '../../config';
 
// fetch con la URL base y el token ya puestos.
// Uso: authFetch('/mantenimiento/123') o authFetch('/mantenimiento', { method: 'POST', body: JSON.stringify(datos) })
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
 