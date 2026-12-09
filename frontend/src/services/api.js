import axios from 'axios';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(
  /\/$/,
  ''
);

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 120000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('astrayu_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('astrayu_token');
      localStorage.removeItem('astrayu_admin');
      if (!window.location.pathname.startsWith('/verify')) {
        window.location.href = '/admin/login';
      }
    }
    return Promise.reject(error);
  }
);

export const loginAdmin = async (username, password) => {
  const { data } = await api.post('/auth/login', { username, password });
  return data;
};

export const fetchMe = async () => {
  const { data } = await api.get('/auth/me');
  return data;
};

export const generateCertificate = async (formData) => {
  const { data } = await api.post('/certificates/generate', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getCertificate = async (id) => {
  const { data } = await api.get(`/certificates/${id}`);
  return data;
};

export const verifyCertificate = async (id) => {
  const { data } = await api.get(`/certificates/${id}/verify`);
  return data;
};

export const getPdfDownloadUrl = (id) =>
  `${API_URL}/api/certificates/${encodeURIComponent(id)}/pdf`;

export const getPhotoUrl = (id) =>
  `${API_URL}/api/certificates/${encodeURIComponent(id)}/photo`;

export const getPreviewUrl = (id) =>
  `${API_URL}/api/certificates/${encodeURIComponent(id)}/preview`;

export { API_URL };
export default api;
