import axios, { AxiosError } from 'axios';
import { LoginRequest, LoginResponse, ProxyRoute, ProxyRouteInput, CertificateFile, CertificatePair } from '../types';

// Use relative URL to leverage nginx proxy, or fallback to localhost for dev
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 errors (unauthorized)
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (data: LoginRequest): Promise<LoginResponse> => {
    const response = await api.post<LoginResponse>('/api/auth/login', data);
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/api/auth/logout');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getMe: async () => {
    const response = await api.get('/api/auth/me');
    return response.data;
  },
};

// Routes API
export const routesAPI = {
  getAll: async (): Promise<ProxyRoute[]> => {
    const response = await api.get<{ routes: ProxyRoute[] }>('/api/routes');
    return response.data.routes;
  },

  getById: async (id: number): Promise<ProxyRoute> => {
    const response = await api.get<{ route: ProxyRoute }>(`/api/routes/${id}`);
    return response.data.route;
  },

  create: async (data: ProxyRouteInput): Promise<ProxyRoute> => {
    const response = await api.post<{ route: ProxyRoute }>('/api/routes', data);
    return response.data.route;
  },

  update: async (id: number, data: ProxyRouteInput): Promise<ProxyRoute> => {
    const response = await api.put<{ route: ProxyRoute }>(`/api/routes/${id}`, data);
    return response.data.route;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/routes/${id}`);
  },

  reload: async (): Promise<void> => {
    await api.post('/api/routes/reload');
  },
};

// Caddy API
export const caddyAPI = {
  getStatus: async () => {
    const response = await api.get('/api/caddy/status');
    return response.data;
  },
};

// Certificates API
export const certificatesAPI = {
  getAll: async (): Promise<CertificateFile[]> => {
    const response = await api.get<{ certificates: CertificateFile[] }>('/api/certificates');
    return response.data.certificates;
  },

  getPairs: async (): Promise<CertificatePair[]> => {
    const response = await api.get<{ pairs: CertificatePair[] }>('/api/certificates/pairs');
    return response.data.pairs;
  },
};

export default api;
