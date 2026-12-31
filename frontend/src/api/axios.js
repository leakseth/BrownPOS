import axios from "axios";

const TOKEN_KEY = "brownpos_token";
const USER_KEY = "brownpos_user";
const UNAUTHORIZED_EVENT = "brownpos:unauthorized";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8081/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);

      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));

      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

export default api;
export { API_BASE_URL, TOKEN_KEY, USER_KEY, UNAUTHORIZED_EVENT };