import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const raw = localStorage.getItem("tholizh_session");
  if (raw) {
    try {
      const session = JSON.parse(raw);
      if (session?.access_token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${session.access_token}`;
      }
    } catch {
      // Ignore malformed storage
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry) {
      original._retry = true;
      const raw = localStorage.getItem("tholizh_session");
      if (raw) {
        try {
          const session = JSON.parse(raw);
          if (session?.refresh_token) {
            const res = await axios.post(
              `${API_BASE_URL}/api/auth/refresh`,
              {},
              { headers: { Authorization: `Bearer ${session.refresh_token}` } }
            );
            const updated = { ...session, access_token: res.data.access_token };
            localStorage.setItem("tholizh_session", JSON.stringify(updated));
            original.headers.Authorization = `Bearer ${res.data.access_token}`;
            return api(original);
          }
        } catch {
          localStorage.removeItem("tholizh_session");
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
