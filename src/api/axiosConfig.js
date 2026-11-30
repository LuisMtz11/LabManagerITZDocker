import axios from "axios";
import CONFIG from "../config";

const api = axios.create({
  baseURL: CONFIG.API_URL, // <- puerto/ruta del backend
});

// Interceptor de REQUEST: agrega el token a cada petición saliente
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de RESPONSE: detecta 401 y fuerza logout
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default api;
