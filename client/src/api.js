import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sw_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('sw_token')) {
      localStorage.removeItem('sw_token');
      localStorage.removeItem('sw_user');
      if (!location.pathname.startsWith('/login')) location.href = '/login';
    }
    return Promise.reject(err);
  }
);

/** Human readable message from an axios error */
export const errMsg = (err) => {
  const d = err.response?.data;
  if (!d) return err.message;
  if (Array.isArray(d.details) && d.details.every((x) => typeof x === 'string')) return `${d.message}: ${d.details.join('; ')}`;
  return d.message || err.message;
};

/** Download a protected file (e.g. hall ticket PDF) */
export async function download(url, filename) {
  const res = await api.get(url, { responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = Object.assign(document.createElement('a'), { href, download: filename });
  a.click();
  URL.revokeObjectURL(href);
}

export default api;
